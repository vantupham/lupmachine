import {
  categoricalFeatureAccuracy,
  categoricalFeatureStrength,
  equalCountBins,
  numericFeatureAccuracy,
  numericFeatureStrength,
} from './shortcut';

describe('equalCountBins', () => {
  test('splits sorted values into equal-sized bins', () => {
    expect(equalCountBins([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 5)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  test('equal values always share a bin', () => {
    const bins = equalCountBins([1, 1, 1, 1, 2, 3], 3);
    expect(new Set(bins.slice(0, 4)).size).toBe(1);
  });
});

describe('numericFeatureAccuracy', () => {
  test('1 when the column separates classes perfectly (e.g. a row index on a file sorted by class)', () => {
    const values = Array.from({ length: 30 }, (_, i) => i + 1);
    const labels = values.map((v) => (v <= 15 ? 0 : 1));
    expect(numericFeatureAccuracy(values, labels, 2)).toBe(1);
  });

  test('about chance when the column is unrelated', () => {
    const values = Array.from({ length: 40 }, (_, i) => i);
    const labels = values.map((v) => v % 2);
    expect(numericFeatureAccuracy(values, labels, 2)).toBeLessThanOrEqual(0.6);
  });
});

describe('categoricalFeatureAccuracy', () => {
  test('majority per value', () => {
    expect(categoricalFeatureAccuracy(['a', 'a', 'a', 'b', 'b'], [0, 0, 1, 1, 1], 2)).toBeCloseTo(0.8);
  });
});

describe('strength for regression', () => {
  test('numeric: absolute Pearson', () => {
    expect(numericFeatureStrength([1, 2, 3], [6, 4, 2])).toBeCloseTo(1);
  });

  test('categorical: correlation ratio', () => {
    expect(categoricalFeatureStrength(['a', 'a', 'b', 'b'], [1, 1, 5, 5])).toBeCloseTo(1);
    expect(categoricalFeatureStrength(['a', 'b', 'a', 'b'], [1, 1, 5, 5])).toBeCloseTo(0);
  });
});
