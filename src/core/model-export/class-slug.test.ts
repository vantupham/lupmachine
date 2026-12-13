import { classSlugs, MAX_SLUG_LENGTH } from './class-slug';

describe('classSlugs', () => {
  test('bỏ dấu tiếng Việt, chữ thường, khoảng trắng thành gạch dưới', () => {
    expect(classSlugs(['Tay trái', 'Đứng yên', 'Ẩm thực!'])).toEqual(['tay_trai', 'dung_yen', 'am_thuc']);
  });

  test('tên trùng sau khi bỏ dấu được đánh số, tên rỗng thành lopN', () => {
    expect(classSlugs(['Cá', 'ca', '???', 'Ca'])).toEqual(['ca', 'ca_2', 'lop3', 'ca_3']);
  });

  test('không dài quá giới hạn, kể cả khi thêm hậu tố', () => {
    const long = 'Một cái tên lớp rất rất dài';
    const slugs = classSlugs([long, long]);
    expect(slugs.every((s) => s.length <= MAX_SLUG_LENGTH)).toBe(true);
    expect(new Set(slugs).size).toBe(2);
    expect(slugs.every((s) => /^[a-z0-9_]+$/.test(s))).toBe(true);
  });
});
