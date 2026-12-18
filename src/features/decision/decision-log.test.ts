import { addDecision, MAX_DECISIONS, suggestionOf, summarizeHunt, summarizeReview, type Decision } from './decision-log';

describe('suggestionOf', () => {
  test('lớp có xác suất cao nhất và độ tin cậy của nó', () => {
    expect(suggestionOf([0.1, 0.7, 0.2])).toEqual({ suggested: 1, confidence: 0.7 });
  });

  test('chưa có xác suất thì không có gợi ý', () => {
    expect(suggestionOf([])).toBeNull();
  });
});

const d = (suggested: number, confidence: number, final: number): Decision => ({ suggested, confidence, final });

describe('summarizeReview', () => {
  test('đếm lần máy chưa chắc, lần em sửa, lần máy chắc mà vẫn sai', () => {
    const decisions = [d(0, 0.95, 0), d(1, 0.55, 0), d(1, 0.9, 2), d(2, 0.6, 2)];
    expect(summarizeReview(decisions, 0.8)).toEqual({ total: 4, unsure: 2, overridden: 2, confidentWrong: 1 });
  });

  test('đúng bằng ngưỡng tính là chắc chắn', () => {
    expect(summarizeReview([d(0, 0.8, 1)], 0.8)).toMatchObject({ unsure: 0, confidentWrong: 1 });
  });
});

describe('summarizeHunt', () => {
  test('đếm lần thử, lần lừa được máy, lần máy sai mà vẫn chắc chắn', () => {
    expect(summarizeHunt([d(0, 0.99, 1), d(1, 0.6, 0), d(2, 0.9, 2)], 0.8)).toEqual({ tries: 3, fooled: 2, fooledConfident: 1 });
  });
});

describe('addDecision', () => {
  test('không sửa danh sách cũ, giữ tối đa số quyết định mới nhất', () => {
    const old: Decision[] = [];
    const next = addDecision(old, d(0, 1, 0));
    expect(old).toEqual([]);
    expect(next).toHaveLength(1);
    const full = Array.from({ length: MAX_DECISIONS }, (_, i) => d(i % 2, 0.5, 0));
    const capped = addDecision(full, d(1, 0.9, 1));
    expect(capped).toHaveLength(MAX_DECISIONS);
    expect(capped.at(-1)).toEqual(d(1, 0.9, 1));
  });
});

describe('bản ghi vào sổ tay', () => {
  const x = {
    percent: (v: number) => `${Math.round(v * 100)}%`,
    reviewTitle: (thr: string) => `Duyệt kết quả, ngưỡng ${thr}`,
    reviewSummary: (s: { total: number; unsure: number; overridden: number; confidentWrong: number }) => `${s.total} lần, ${s.unsure} chưa chắc, sửa ${s.overridden}, chắc mà sai ${s.confidentWrong}`,
    reviewLine: (n: number, m: string, c: string, f: string) => `${n}. ${m} (${c}) → ${f}`,
    huntTitle: (s: { fooled: number; tries: number; goal: number }) => `Săn lỗi ${s.fooled}/${s.tries}, mục tiêu ${s.goal}`,
    huntLine: (n: number, tried: string, truth: string, m: string, c: string, fooled: boolean) => `${n}. ${tried}: đúng ${truth}, máy ${m} (${c})${fooled ? ' lừa được' : ''}`,
    huntReason: (r: string) => `Vì sao: ${r}`,
  };

  test('duyệt kết quả: tiêu đề, tóm tắt, từng lần', async () => {
    const { reviewNoteText } = await import('./decision-note');
    expect(reviewNoteText([d(0, 0.92, 1), d(1, 0.5, 1)], ['Mèo', 'Chó'], 0.8, x)).toBe(
      'Duyệt kết quả, ngưỡng 80%\n2 lần, 1 chưa chắc, sửa 1, chắc mà sai 1\n1. Mèo (92%) → Chó\n2. Chó (50%) → Chó',
    );
  });

  test('săn lỗi: từng lần thử và lời giải thích; lần thử không ghi gì thì để gạch', async () => {
    const { huntNoteText } = await import('./decision-note');
    const tries: Decision[] = [{ ...d(0, 0.9, 1), tried: 'ảnh tối' }, d(1, 0.7, 1)];
    expect(huntNoteText(tries, ['Mèo', 'Chó'], 0.8, ' Thiếu ảnh tối ', x)).toBe(
      'Săn lỗi 1/2, mục tiêu 3\n1. ảnh tối: đúng Chó, máy Mèo (90%) lừa được\n2. –: đúng Chó, máy Chó (70%)\nVì sao: Thiếu ảnh tối',
    );
  });

  test('có mẫu thì ghi kèm mẫu ở cuối dòng', async () => {
    const { reviewNoteText } = await import('./decision-note');
    expect(reviewNoteText([{ ...d(0, 0.9, 0), sample: 'trời đẹp' }], ['Vui', 'Buồn'], 0.8, x).split('\n')[2]).toBe('1. Vui (90%) → Vui · "trời đẹp"');
  });
});

describe('shortSample', () => {
  test('gộp khoảng trắng và cắt câu dài', async () => {
    const { shortSample, SAMPLE_MAX_LENGTH } = await import('./decision-log');
    expect(shortSample('  a \n b  ')).toBe('a b');
    const long = shortSample('x'.repeat(200));
    expect(long).toHaveLength(SAMPLE_MAX_LENGTH);
    expect(long.endsWith('…')).toBe(true);
  });
});
