import { DEVICE_WATTS, estimateTrainCost, LARGE_MODEL_WH, powerOfTen, timed } from './train-cost';

describe('chi phí huấn luyện', () => {
  test('1 giây trên máy 15 W ≈ 15/3600 Wh; đèn LED 10 W sáng 1,5 giây', () => {
    const cost = estimateTrainCost(1000);
    expect(cost.wh).toBeCloseTo(DEVICE_WATTS / 3600, 10);
    expect(cost.ledSeconds).toBeCloseTo(1.5, 10);
    expect(cost.phoneShare).toBeCloseTo(DEVICE_WATTS / 3600 / 15, 10);
    expect(cost.largeModelTimes).toBeCloseTo(LARGE_MODEL_WH / (DEVICE_WATTS / 3600), 0);
  });

  test('0 ms vẫn có số so sánh hữu hạn; số âm hoặc quá lớn bị từ chối', () => {
    expect(Number.isFinite(estimateTrainCost(0).largeModelTimes)).toBe(true);
    expect(estimateTrainCost(0).ms).toBe(0);
    expect(() => estimateTrainCost(-1)).toThrow(RangeError);
    expect(() => estimateTrainCost(Number.NaN)).toThrow(RangeError);
    expect(() => estimateTrainCost(1e9)).toThrow(RangeError);
  });

  test('timed đo bằng đồng hồ được truyền vào', () => {
    const ticks = [100, 142.5];
    const result = timed(() => 'xong', () => ticks.shift() ?? 0);
    expect(result).toEqual({ value: 'xong', ms: 42.5 });
  });

  test('powerOfTen lấy bậc 10', () => {
    expect(powerOfTen(3.4e12)).toBe(12);
    expect(powerOfTen(9.99)).toBe(0);
    expect(() => powerOfTen(0)).toThrow(RangeError);
  });
});
