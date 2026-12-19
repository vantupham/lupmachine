import { act, renderHook } from '@testing-library/react';
import { useTraining } from './useTraining';

const data = {
  train: { xs: [[1, 0], [0, 1], [0.9, 0.1], [0.1, 0.9]].map((v) => Float32Array.from(v)), ys: [0, 1, 0, 1] },
  test: null,
};
const options = { epochs: 3, learningRate: 0.1, batchSize: 2, seed: 1 };

describe('useTraining: thời gian máy thật sự tính', () => {
  afterEach(() => vi.useRealTimers());

  test('chế độ từng bước: lúc chờ học sinh bấm không được cộng vào thời gian tính', () => {
    vi.useFakeTimers();
    // Mỗi lần gọi performance.now() đồng hồ nhích 5 ms: mỗi lượt tính đo được đúng 5 ms.
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (clock += 5));
    const onDone = vi.fn();
    const { result } = renderHook(() => useTraining());

    act(() => result.current.start(data, options, 'step', onDone));
    act(() => vi.runOnlyPendingTimers());
    expect(result.current.status).toBe('waiting-step');
    clock += 60_000; // học sinh nghĩ một phút rồi mới bấm
    for (let i = 0; i < 10 && result.current.status !== 'done'; i++) act(() => result.current.step());

    expect(result.current.status).toBe('done');
    // Mỗi lần next() (mỗi ảnh chụp lượt, cộng lần cuối báo hết) tốn đúng 5 ms; phút chờ không được tính.
    const snapshots = result.current.snapshots.length;
    expect(snapshots).toBeGreaterThan(0);
    expect(onDone).toHaveBeenCalledWith(expect.any(Array), 5 * (snapshots + 1));
  });
});
