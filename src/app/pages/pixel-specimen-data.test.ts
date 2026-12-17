import { describe, expect, it } from 'vitest';
import { SPECIMEN_PIXELS, SPECIMEN_SIZE, SPECIMEN_STAGES, nextStage, toGray } from './pixel-specimen-data';

describe('pixel-specimen-data', () => {
  it('đổi màu sang độ sáng 0–255 theo trọng số mắt người', () => {
    expect(toGray('#000000')).toBe(0);
    expect(toGray('#ffffff')).toBe(255);
    expect(toGray('#ff0000')).toBe(76);
  });

  it('báo lỗi khi màu không đúng dạng #rrggbb', () => {
    expect(() => toGray('red')).toThrow();
  });

  it('ảnh hà mã là lưới vuông, mỗi ô có độ sáng hợp lệ', () => {
    expect(SPECIMEN_SIZE).toBe(14);
    expect(SPECIMEN_PIXELS).toHaveLength(SPECIMEN_SIZE * SPECIMEN_SIZE);
    for (const pixel of SPECIMEN_PIXELS) {
      expect(pixel.gray).toBeGreaterThanOrEqual(0);
      expect(pixel.gray).toBeLessThanOrEqual(255);
    }
  });

  it('các chặng chạy vòng: ảnh → điểm ảnh → độ sáng → con số → ảnh', () => {
    expect(SPECIMEN_STAGES.map(nextStage)).toEqual(['pixels', 'gray', 'numbers', 'photo']);
  });
});
