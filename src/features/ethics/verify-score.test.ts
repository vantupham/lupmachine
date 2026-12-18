import { CLAIM_KINDS, VERIFY_CASES, VERIFY_STEPS, type VerifyCase } from '@/content/ethics/verify';
import { isCaseComplete, scoreCase } from './verify-score';

const item: VerifyCase = {
  id: 'x',
  title: 'x',
  prompt: 'x',
  claims: [
    { text: 'a', kind: 'ok', note: '' },
    { text: 'b', kind: 'wrong', note: '' },
    { text: 'c', kind: 'fake-source', note: '' },
  ],
  missing: { question: 'q', options: ['p', 'q'], answerIndex: 1, note: '' },
};

describe('scoreCase', () => {
  test('mỗi câu đánh đúng loại được một điểm, ý bỏ sót thêm một điểm', () => {
    expect(scoreCase(item, { 0: 'ok', 1: 'wrong', 2: 'ok' }, 1)).toEqual({ correct: 3, total: 4, caught: 1, planted: 2 });
  });

  test('chưa đánh dấu thì không có điểm', () => {
    expect(scoreCase(item, {}, null)).toEqual({ correct: 0, total: 4, caught: 0, planted: 2 });
  });
});

describe('isCaseComplete', () => {
  test('phải đánh dấu đủ mọi câu và chọn ý bỏ sót', () => {
    expect(isCaseComplete(item, { 0: 'ok', 1: 'ok', 2: 'ok' }, null)).toBe(false);
    expect(isCaseComplete(item, { 0: 'ok', 1: 'ok' }, 0)).toBe(false);
    expect(isCaseComplete(item, { 0: 'ok', 1: 'ok', 2: 'ok' }, 0)).toBe(true);
  });
});

describe('nội dung Phòng kiểm chứng', () => {
  test('mỗi câu trả lời có cả câu đúng, câu sai sự thật và nguồn bịa', () => {
    for (const c of VERIFY_CASES) {
      expect(new Set(c.claims.map((claim) => claim.kind))).toEqual(new Set(CLAIM_KINDS));
      for (const claim of c.claims) expect(claim.note.length).toBeGreaterThan(0);
      if (c.missing) expect(c.missing.options[c.missing.answerIndex]).toBeDefined();
    }
    expect(new Set(VERIFY_CASES.map((c) => c.id)).size).toBe(VERIFY_CASES.length);
    expect(VERIFY_STEPS).toHaveLength(4);
  });
});
