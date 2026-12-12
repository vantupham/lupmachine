import { describe, expect, it } from 'vitest';
import { euclidean } from '@/core/algorithms/knn';
import { distanceSteps, storeCounts } from './knn-sample';

describe('distanceSteps', () => {
  it('shows every cell when the vector is short and matches the Euclidean distance', () => {
    const a = [1, 2, 3];
    const b = [4, 2, 1];
    const steps = distanceSteps(a, b, 12);
    expect(steps.terms.map((term) => term.squared)).toEqual([9, 0, 4]);
    expect(steps.rest).toBe(0);
    expect(steps.sum).toBe(13);
    expect(steps.distance).toBeCloseTo(euclidean(a, b), 12);
  });

  it('keeps the largest cells in vector order and sums the rest', () => {
    const a = [0, 0, 0, 0, 0];
    const b = [1, 5, 2, 4, 3];
    const steps = distanceSteps(a, b, 2);
    expect(steps.terms.map((term) => term.index)).toEqual([1, 3]);
    expect(steps.rest).toBe(1 + 4 + 9);
    expect(steps.sum).toBe(55);
  });

  it('rejects vectors of different lengths', () => {
    expect(() => distanceSteps([1], [1, 2], 3)).toThrow(RangeError);
  });
});

describe('storeCounts', () => {
  it('counts stored samples per class', () => {
    expect(storeCounts([0, 2, 2, 1, 2], 3)).toEqual([1, 1, 3]);
  });
});
