import { createRng } from '@/core/random/seeded-rng';
import { groupGuessAccuracy, knnLabelSuspects, nearestNeighbors } from './vector-checks';
import { countLabels, pearson, quantile, tukeyFence } from './stats';

/** Hai cụm tách xa: lớp 0 quanh (0, 0), lớp 1 quanh (10, 10). */
function twoClusters(perClass: number, seed = 1): { vectors: number[][]; labels: number[] } {
  const rng = createRng(seed);
  const vectors: number[][] = [];
  const labels: number[] = [];
  for (const [c, center] of [0, 10].entries()) {
    for (let i = 0; i < perClass; i++) {
      vectors.push([center + rng() - 0.5, center + rng() - 0.5]);
      labels.push(c);
    }
  }
  return { vectors, labels };
}

describe('nearestNeighbors', () => {
  test('excludes the point itself and breaks distance ties by index', () => {
    expect(nearestNeighbors([[0], [1], [-1], [5]], 2)).toEqual([[1, 2], [0, 2], [0, 1], [1, 0]]);
  });

  test('cosine ignores length', () => {
    expect(nearestNeighbors([[1, 0], [5, 0.1], [0, 1]], 1, 'cosine')[0]).toEqual([1]);
  });
});

describe('knnLabelSuspects', () => {
  test('finds a flipped label inside the other cluster', () => {
    const { vectors, labels } = twoClusters(10);
    const flipped = labels.map((y, i) => (i === 3 ? 1 : y));
    expect(knnLabelSuspects(vectors, flipped, { k: 5, minAgree: 5 })).toEqual([{ index: 3, suggested: 0, agree: 5 }]);
  });

  test('clean, well separated data has no suspects', () => {
    const { vectors, labels } = twoClusters(10);
    expect(knnLabelSuspects(vectors, labels, { k: 5, minAgree: 4 })).toEqual([]);
  });

  test('does not flag a point whose neighbours are split', () => {
    const vectors = [[0], [1], [2], [3], [4], [5]];
    expect(knnLabelSuspects(vectors, [0, 0, 1, 0, 1, 1], { k: 4, minAgree: 4 })).toEqual([]);
  });
});

describe('groupGuessAccuracy', () => {
  test('near 0.5 when the two groups are mixed at random', () => {
    const { vectors } = twoClusters(40, 7);
    const rng = createRng(3);
    const groups = vectors.map(() => (rng() < 0.5 ? 0 : 1));
    expect(groupGuessAccuracy(vectors, groups, 5)).toBeLessThan(0.7);
  });

  test('near 1 when the groups are different clusters', () => {
    const { vectors, labels } = twoClusters(20);
    expect(groupGuessAccuracy(vectors, labels, 5)).toBe(1);
  });

  test('a small group is not drowned by a large one', () => {
    const { vectors, labels } = twoClusters(20);
    const small = vectors.slice(0, 26);
    expect(groupGuessAccuracy(small, labels.slice(0, 26), 5)).toBe(1);
  });
});

describe('stats', () => {
  test('quantile interpolates like numpy', () => {
    expect(quantile([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75);
    expect(quantile([], 0.5)).toBeNaN();
  });

  test('tukeyFence with k = 3', () => {
    expect(tukeyFence([1, 2, 3, 4, 5], 3)).toEqual({ low: -4, high: 10 });
  });

  test('pearson', () => {
    expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(pearson([1, 1, 1], [1, 2, 3])).toBe(0);
  });

  test('countLabels', () => {
    expect(countLabels([0, 2, 2], 3)).toEqual([1, 0, 2]);
  });
});
