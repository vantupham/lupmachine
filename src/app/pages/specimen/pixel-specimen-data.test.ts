import { describe, expect, it } from 'vitest';
import { ANIMAL_IDS, SPECIMEN_SIZE, SPECIMEN_STAGES, nextAnimal, nextStage, randomAnimal, specimenPixels, toGray } from './pixel-specimen-data';

describe('pixel-specimen-data', () => {
  it('đổi màu sang độ sáng 0–255 theo trọng số mắt người', () => {
    expect(toGray('#000000')).toBe(0);
    expect(toGray('#ffffff')).toBe(255);
    expect(toGray('#ff0000')).toBe(76);
  });

  it('báo lỗi khi màu không đúng dạng #rrggbb', () => {
    expect(() => toGray('red')).toThrow();
  });

  it.each(ANIMAL_IDS)('ảnh %s là lưới vuông 14×14, mỗi ô có độ sáng hợp lệ', (animal) => {
    const pixels = specimenPixels(animal);
    expect(pixels).toHaveLength(SPECIMEN_SIZE * SPECIMEN_SIZE);
    for (const pixel of pixels) {
      expect(pixel.gray).toBeGreaterThanOrEqual(0);
      expect(pixel.gray).toBeLessThanOrEqual(255);
    }
  });

  it('có 5 con vật: hà mã, voi, thỏ, mèo, gấu trúc', () => {
    expect(ANIMAL_IDS).toEqual(['hippo', 'elephant', 'rabbit', 'cat', 'panda']);
  });

  it('chọn con bắt đầu theo số ngẫu nhiên, kể cả hai đầu khoảng [0, 1)', () => {
    expect(randomAnimal(() => 0)).toBe('hippo');
    expect(randomAnimal(() => 0.5)).toBe('rabbit');
    expect(randomAnimal(() => 0.9999)).toBe('panda');
  });

  it('hết một vòng thì sang con kế tiếp, hết danh sách thì quay lại con đầu', () => {
    expect(ANIMAL_IDS.map(nextAnimal)).toEqual(['elephant', 'rabbit', 'cat', 'panda', 'hippo']);
  });

  it('các chặng chạy vòng: ảnh → điểm ảnh → độ sáng → con số → ảnh', () => {
    expect(SPECIMEN_STAGES.map(nextStage)).toEqual(['pixels', 'gray', 'numbers', 'photo']);
  });
});
