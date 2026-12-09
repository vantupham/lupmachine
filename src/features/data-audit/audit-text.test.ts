import i18n from '@/i18n';
import { finding } from '@/core/data-audit/class-checks';
import { buildReport } from '@/core/data-audit/report';
import type { AuditFinding } from '@/core/data-audit/types';
import { NOTE_TEXT_MAX_LENGTH } from '@/storage/schemas/notebook';
import { auditNoteText, auditTexts } from './audit-text';

const t = i18n.t.bind(i18n);

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

describe('Câu chữ của phiếu phân tích lỗi', () => {
  test('câu riêng theo ngữ cảnh trước, rồi câu gốc', () => {
    const report = buildReport([finding('leak', 'duplicate-across', { count: 2, test: 20 })], []);
    const leak = report.categories.find((c) => c.category === 'leak')!;
    expect(auditTexts(t, i18n, ['audio', 'sample']).summary(leak)).toBe('2 trên 20 mẫu Kiểm tra trùng y hệt một mẫu Huấn luyện.');
    expect(auditTexts(t, i18n, ['image', 'sample']).summary(leak)).toBe('2 trên 20 mẫu Kiểm tra trùng y hệt một mẫu Huấn luyện.');
    expect(auditTexts(t, i18n).summary(leak)).not.toContain('mẫu Kiểm tra');
  });

  test('số viết theo ngôn ngữ đang dùng', () => {
    const report = buildReport([finding('shift', 'split-differs', { percent: 81.5 })], []);
    const shift = report.categories.find((c) => c.category === 'shift')!;
    expect(auditTexts(t, i18n, ['image']).summary(shift)).toContain('81,5 %');
  });
});

describe('Bản ghi vào Sổ tay', () => {
  test('kết luận, rồi mỗi nhóm một dòng: tốt chỉ ghi trạng thái, có phát hiện ghi đủ, chưa đo được ghi lý do', () => {
    const report = buildReport(
      [finding('noise', 'flat-images', { count: 1 }), finding('noise', 'dark-images', { count: 2 }), finding('leak', 'duplicate-images-across', { count: 3, test: 10 }, [], 'error')],
      [{ category: 'shift', reason: 'few-test', params: { minimum: 10 } }],
    );
    const lines = auditNoteText(report, auditTexts(t, i18n, ['image', 'sample']), t).split('\n');
    expect(lines[0]).toBe('Cần sửa trước khi dạy máy · Đã kiểm 7/8 nhóm');
    expect(lines).toHaveLength(9);
    expect(lines).toContain('• Thiếu dữ liệu: Tốt');
    expect(lines).toContain('• Nhiễu, ngoại lệ: Cần xem. 1 ảnh gần như một màu (trơn, mờ hẳn hoặc chụp hỏng). 2 ảnh quá tối, khó thấy vật.');
    expect(lines).toContain('• Rò rỉ dữ liệu: Lỗi nặng. 3 trên 10 ảnh Kiểm tra gần như y hệt một ảnh Huấn luyện.');
    expect(lines).toContain('• Dịch chuyển phân bố: Chưa đo được. Cần ít nhất 10 ảnh Kiểm tra.');
  });

  test('phiếu quá dài: mỗi nhóm chỉ ghi phát hiện đầu tiên, không nhóm nào bị mất', () => {
    const many: AuditFinding[] = [
      ...Array.from({ length: 200 }, (_, i) => finding('noise', 'flat-images', { count: i + 1 })),
      finding('leak', 'duplicate-images-across', { count: 3, test: 10 }, [], 'error'),
    ];
    const text = auditNoteText(buildReport(many, []), auditTexts(t, i18n, ['image']), t);
    expect(text.length).toBeLessThanOrEqual(NOTE_TEXT_MAX_LENGTH);
    const lines = text.split('\n');
    expect(lines).toHaveLength(9);
    expect(lines).toContain('• Nhiễu, ngoại lệ: Cần xem. 1 ảnh gần như một màu (trơn, mờ hẳn hoặc chụp hỏng).');
    expect(lines).toContain('• Rò rỉ dữ liệu: Lỗi nặng. 3 trên 10 ảnh Kiểm tra gần như y hệt một ảnh Huấn luyện.');
  });

  test('tiếng Anh', async () => {
    await i18n.changeLanguage('en');
    const text = auditNoteText(buildReport([], []), auditTexts(t, i18n), t);
    expect(text.split('\n')[0]).toBe('Ready · Checked 8/8 groups');
  });
});
