import { describe, expect, test } from 'vitest';
import type { ActivationTensor } from '@/core/ml/feature-maps';
import { FEATURE_MAP_LAYERS } from '@/core/ml/feature-model';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import { channelMean, denseSteps, globalAveragePool, NETWORK_STAGES, stageIndexOfSize } from './image-network';

/** 2 × 2 × 3: kênh c ở vị trí i có giá trị i * 10 + c. */
const TENSOR: ActivationTensor = {
  layer: 'out_relu',
  height: 2,
  width: 2,
  channels: 3,
  data: Float32Array.from({ length: 12 }, (_, n) => Math.floor(n / 3) * 10 + (n % 3)),
};

describe('NETWORK_STAGES', () => {
  test('khớp đúng các tầng có bản đồ đặc trưng, cạnh ảnh giảm dần 112 → 7', () => {
    expect(NETWORK_STAGES.map((s) => s.layer)).toEqual(FEATURE_MAP_LAYERS.map((l) => l.name));
    expect(NETWORK_STAGES.map((s) => s.size)).toEqual([112, 56, 28, 14, 7]);
    expect(stageIndexOfSize(28)).toBe(2);
    expect(stageIndexOfSize(224)).toBe(-1);
  });
});

describe('channelMean', () => {
  test('lấy đủ H × W số của một kênh, cộng lại rồi chia đều', () => {
    const m = channelMean(TENSOR, 1);
    expect(Array.from(m.values)).toEqual([1, 11, 21, 31]);
    expect(m.sum).toBe(64);
    expect(m.mean).toBe(16);
  });

  test('kênh không tồn tại thì báo lỗi', () => {
    expect(() => channelMean(TENSOR, 3)).toThrow(RangeError);
  });
});

describe('globalAveragePool', () => {
  test('mỗi kênh thành một số, đúng bằng channelMean', () => {
    const pooled = globalAveragePool(TENSOR);
    expect(Array.from(pooled)).toEqual([15, 16, 17]);
    expect(pooled[2]).toBe(channelMean(TENSOR, 2).mean);
  });
});

describe('denseSteps', () => {
  const params: SoftmaxParams = { numClasses: 2, dim: 3, weights: Float32Array.from([1, -2, 0.5, 0, 0, 0]), bias: Float32Array.from([0.25, 0]) };

  test('các tích lớn nhất theo trị tuyệt đối, cộng với bias ra đúng logit', () => {
    const steps = denseSteps(params, [2, 1, 4], 0, 2);
    expect(steps.terms.map((t) => [t.index, t.product])).toEqual([
      [0, 2],
      [1, -2],
    ]);
    expect(steps.logits[0]).toBeCloseTo(2 - 2 + 2 + 0.25);
    expect(steps.bias).toBe(0.25);
    expect(steps.proba[0]! + steps.proba[1]!).toBeCloseTo(1);
    expect(steps.proba[0]!).toBeGreaterThan(steps.proba[1]!);
  });

  test('trọng số bằng 0 thì xác suất chia đều', () => {
    const zero = { ...params, weights: new Float32Array(6), bias: new Float32Array(2) };
    const steps = denseSteps(zero, [2, 1, 4], 1, 3);
    expect(Array.from(steps.proba)).toEqual([0.5, 0.5]);
  });

  test('sai độ dài vector hoặc sai lớp thì báo lỗi', () => {
    expect(() => denseSteps(params, [1, 2], 0, 1)).toThrow(RangeError);
    expect(() => denseSteps(params, [1, 2, 3], 2, 1)).toThrow(RangeError);
  });
});
