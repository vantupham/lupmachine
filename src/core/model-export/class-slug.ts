/**
 * Tên lớp "không dấu" để gửi qua cổng Serial tới micro:bit, Yolo:Bit, Arduino: các bo mạch này
 * hiển thị và so sánh chuỗi ASCII dễ hơn chữ tiếng Việt có dấu. Ví dụ "Tay trái" → "tay_trai".
 */
export const MAX_SLUG_LENGTH = 16;

function baseSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/_+$/, '');
}

/** Mỗi lớp một tên không dấu, không trùng nhau (trùng thì thêm _2, _3…; rỗng thì "lop1", "lop2"…). */
export function classSlugs(classNames: readonly string[]): string[] {
  const used = new Set<string>();
  return classNames.map((name, i) => {
    const base = baseSlug(name) || `lop${i + 1}`;
    let slug = base;
    for (let n = 2; used.has(slug); n++) {
      const suffix = `_${n}`;
      slug = `${base.slice(0, MAX_SLUG_LENGTH - suffix.length)}${suffix}`;
    }
    used.add(slug);
    return slug;
  });
}
