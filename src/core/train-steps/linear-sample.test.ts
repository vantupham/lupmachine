import { describe, expect, test } from 'vitest';
import { fitLogisticHistory, logisticRelativeScore, type LogisticModel } from '@/core/algorithms/logistic-regression';
import { linearSampleSteps, logisticSampleSteps, trueProbaByIteration } from './linear-sample';

const binary: LogisticModel = { numClasses: 2, weights: [[2, -1, 0.5]], intercepts: [0.25], converged: true };
const multi: LogisticModel = { numClasses: 3, weights: [[1, 0], [0, 1], [-1, -1]], intercepts: [0.3, 0, -0.3], converged: true };

describe('logisticSampleSteps', () => {
  test('2 lớp, lớp đúng là lớp 2: điểm = w·x + b và các tích theo thứ tự đặc trưng khi lấy hết', () => {
    const steps = logisticSampleSteps(binary, [1, 2, 4], 1, 10);
    expect(steps.terms.map((t) => t.product)).toEqual([2, -2, 2]);
    expect(steps.base).toBe(0.25);
    expect(steps.score).toBeCloseTo(2.25);
    expect(steps.proba[1]).toBeCloseTo(1 / (1 + Math.exp(-2.25)));
  });

  test('2 lớp, lớp đúng là lớp 1: mọi dấu đảo lại để số dương vẫn là "kéo về lớp đúng"', () => {
    const steps = logisticSampleSteps(binary, [1, 2, 4], 0, 2);
    expect(steps.score).toBeCloseTo(-2.25);
    expect(steps.terms).toHaveLength(2);
    expect(steps.terms.map((t) => t.index)).toEqual([0, 1]);
  });

  test('từ 3 lớp: điểm bằng đúng điểm tương đối của mô hình', () => {
    const x = [0.5, 2];
    for (const cls of [0, 1, 2]) expect(logisticSampleSteps(multi, x, cls, 5).score).toBeCloseTo(logisticRelativeScore(multi, x, cls));
  });

  test('sai lớp hoặc sai số đặc trưng thì báo lỗi', () => {
    expect(() => logisticSampleSteps(binary, [1, 2, 4], 2, 1)).toThrow(RangeError);
    expect(() => logisticSampleSteps(binary, [1, 2], 1, 1)).toThrow(RangeError);
  });
});

describe('trueProbaByIteration', () => {
  test('vòng 0 (trọng số bằng 0) đoán đều, càng lặp lớp đúng càng chắc', () => {
    const xs = [[0], [1], [3], [4]];
    const ys = [0, 0, 1, 1];
    const { history } = fitLogisticHistory(xs, ys, 2, { c: 10 });
    const p = trueProbaByIteration(history, [4], 1);
    expect(p[0]).toBeCloseTo(0.5);
    expect(p.at(-1)!).toBeGreaterThan(0.8);
  });
});

describe('linearSampleSteps', () => {
  test('ŷ = Σ w·x + b, sai số = ŷ − y', () => {
    const steps = linearSampleSteps({ weights: [2, -1], intercept: 1 }, [3, 4], 5, 10);
    expect(steps.terms.map((t) => t.product)).toEqual([6, -4]);
    expect(steps.prediction).toBe(3);
    expect(steps.error).toBe(-2);
  });

  test('sai số đặc trưng thì báo lỗi', () => {
    expect(() => linearSampleSteps({ weights: [2], intercept: 0 }, [1, 2], 0, 1)).toThrow(RangeError);
  });
});
