import { describe, expect, test } from 'vitest';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import { guessesByEpoch, settledEpoch, topWeightChanges } from './epoch-prediction';

/** 2 lớp, 2 chiều: điểm lớp 0 = a·x[0], lớp 1 = 0. */
const paramsWith = (a: number): SoftmaxParams => ({ numClasses: 2, dim: 2, weights: Float32Array.from([a, 0, 0, 0]), bias: new Float32Array(2) });

describe('guessesByEpoch', () => {
  test('xác suất và lớp đoán ở từng epoch, bỏ qua epoch sai số chiều', () => {
    const snapshots = [
      { epoch: 0, params: paramsWith(-1) },
      { epoch: 1, params: paramsWith(0) },
      { epoch: 2, params: paramsWith(2) },
      { epoch: 3, params: { ...paramsWith(1), dim: 3, weights: new Float32Array(6) } },
    ];
    const guesses = guessesByEpoch(snapshots, [1, 0]);
    expect(guesses.map((g) => g.epoch)).toEqual([0, 1, 2]);
    expect(guesses.map((g) => g.predicted)).toEqual([1, 0, 0]);
    expect(guesses[1]!.proba[0]).toBeCloseTo(0.5);
    expect(guesses[2]!.proba[0]).toBeGreaterThan(0.8);
  });
});

describe('settledEpoch', () => {
  const g = (epoch: number, predicted: number) => ({ epoch, predicted, proba: new Float64Array(2) });

  test('epoch đầu tiên đoán đúng và giữ đúng tới cuối', () => {
    expect(settledEpoch([g(0, 1), g(1, 0), g(2, 1), g(3, 0), g(4, 0)], 0)).toBe(3);
    expect(settledEpoch([g(0, 0), g(1, 0)], 0)).toBe(0);
  });

  test('cuối cùng vẫn sai, hoặc chưa có epoch nào, thì null', () => {
    expect(settledEpoch([g(0, 0), g(1, 1)], 0)).toBeNull();
    expect(settledEpoch([], 0)).toBeNull();
  });
});

describe('topWeightChanges', () => {
  const before: SoftmaxParams = { numClasses: 2, dim: 3, weights: Float32Array.from([1, 2, 3, 4, 5, 6]), bias: new Float32Array(2) };

  test('các trọng số của lớp đổi nhiều nhất, có giá trị trước và sau', () => {
    const changes = topWeightChanges(before, [0.01, -0.5, 0.2], 1, 2);
    expect(changes.map((c) => c.index)).toEqual([1, 2]);
    expect(changes[0]!.before).toBe(5);
    expect(changes[0]!.after).toBeCloseTo(4.5);
    expect(changes[1]!.after).toBeCloseTo(6.2);
  });

  test('sai độ dài hoặc sai lớp thì báo lỗi', () => {
    expect(() => topWeightChanges(before, [1, 2], 0, 1)).toThrow(RangeError);
    expect(() => topWeightChanges(before, [1, 2, 3], 2, 1)).toThrow(RangeError);
  });
});
