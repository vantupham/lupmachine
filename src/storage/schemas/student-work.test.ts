import { completeAiUse, isReflectionComplete, parseAiUseDraft, parseReflection, EMPTY_AI_USE, EMPTY_REFLECTION } from './student-work';

const entry = { tool: 'Chatbot', purpose: 'Hỏi nghĩa của ma trận nhầm lẫn', check: 'So với sách giáo khoa' };

describe('completeAiUse', () => {
  test('chưa chọn có hay không thì chưa đủ', () => {
    expect(completeAiUse(EMPTY_AI_USE)).toBeNull();
  });

  test('chọn không dùng thì đủ, bỏ các mục đã gõ dở', () => {
    expect(completeAiUse({ used: false, entries: [{ tool: 'x', purpose: '', check: '' }] })).toEqual({ used: false, entries: [] });
  });

  test('có dùng nhưng chưa ghi công cụ nào thì chưa đủ', () => {
    expect(completeAiUse({ used: true, entries: [] })).toBeNull();
  });

  test('có dùng mà một mục thiếu cách kiểm chứng thì chưa đủ', () => {
    expect(completeAiUse({ used: true, entries: [entry, { ...entry, check: '  ' }] })).toBeNull();
  });

  test('có dùng, mọi mục đủ 3 ô thì đủ', () => {
    expect(completeAiUse({ used: true, entries: [entry] })).toEqual({ used: true, entries: [entry] });
  });
});

describe('isReflectionComplete', () => {
  test('cần đủ 3 câu', () => {
    expect(isReflectionComplete(EMPTY_REFLECTION)).toBe(false);
    expect(isReflectionComplete({ expected: 'a', actual: 'b', next: ' ' })).toBe(false);
    expect(isReflectionComplete({ expected: 'a', actual: 'b', next: 'c' })).toBe(true);
  });
});

describe('đọc bản nháp đã lưu', () => {
  test('dữ liệu hỏng hoặc chưa có thì về bản trống', () => {
    expect(parseAiUseDraft(undefined)).toEqual(EMPTY_AI_USE);
    expect(parseAiUseDraft({ used: 'có' })).toEqual(EMPTY_AI_USE);
    expect(parseReflection(null)).toEqual(EMPTY_REFLECTION);
  });

  test('giữ bản nháp hợp lệ', () => {
    const draft = { used: true, entries: [{ ...entry, check: '' }] };
    expect(parseAiUseDraft(draft)).toEqual(draft);
  });
});
