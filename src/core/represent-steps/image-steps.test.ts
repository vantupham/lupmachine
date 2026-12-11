import { cosineSteps, funnelCount, MOBILENET_FUNNEL, vectorWindow } from './image-steps';

describe('MOBILENET_FUNNEL', () => {
  test('bắt đầu ở 150.528 số của ảnh, kết thúc ở 1.280 số', () => {
    expect(funnelCount(MOBILENET_FUNNEL[0]!)).toBe(150_528);
    expect(funnelCount(MOBILENET_FUNNEL.at(-1)!)).toBe(1280);
  });
});

describe('vectorWindow', () => {
  const v = Float32Array.from({ length: 40 }, (_, i) => i / 10);

  test('cửa sổ chứa ô được chọn, bắt đầu ở bội số của cỡ cửa sổ', () => {
    const w = vectorWindow(v, 21, 16);
    expect(w.start).toBe(16);
    expect(w.cells.map((c) => c.source)).toEqual(Array.from({ length: 16 }, (_, i) => 16 + i));
    expect(w.cells[0]!.value).toBeCloseTo(1.6);
  });

  test('cửa sổ cuối ngắn hơn; chỉ số vượt quá thì kẹp lại', () => {
    expect(vectorWindow(v, 39, 16).cells).toHaveLength(8);
    expect(vectorWindow(v, 999, 16).start).toBe(32);
    expect(vectorWindow(v, -5, 16).start).toBe(0);
  });
});

describe('cosineSteps', () => {
  test('tích từng ô, tổng và cosine', () => {
    const s = cosineSteps([1, 2, 3], [4, 5, 6], 2);

    expect(s.terms).toEqual([
      { index: 0, a: 1, b: 4, product: 4 },
      { index: 1, a: 2, b: 5, product: 10 },
    ]);
    expect(s.dot).toBe(32);
    expect(s.cosine).toBeCloseTo(32 / (Math.sqrt(14) * Math.sqrt(77)));
  });

  test('vector toàn 0: cosine bằng 0 thay vì NaN', () => {
    expect(cosineSteps([0, 0], [1, 2], 2).cosine).toBe(0);
  });
});
