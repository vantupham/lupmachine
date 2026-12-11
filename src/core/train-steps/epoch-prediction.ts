/**
 * Bước 4 (dự án ảnh): một ảnh được tầng Dense đoán ra sao qua từng epoch, và các trọng số
 * đổi nhiều nhất trong một bước học. Các hàm thuần, dùng trọng số thật của lần huấn luyện.
 */
import { predictProba, type SoftmaxParams } from '@/core/ml/softmax-regression';
import { argmax } from '@/core/ml/metrics';

export interface EpochGuess {
  readonly epoch: number;
  readonly proba: Float64Array;
  /** Lớp máy đoán (xác suất lớn nhất). */
  readonly predicted: number;
}

/** Xác suất mỗi lớp của vector `x` ở từng epoch đã lưu. */
export function guessesByEpoch(snapshots: readonly { readonly epoch: number; readonly params: SoftmaxParams }[], x: ArrayLike<number>): EpochGuess[] {
  return snapshots
    .filter((s) => s.params.dim === x.length)
    .map((s) => {
      const proba = predictProba(s.params, x);
      return { epoch: s.epoch, proba, predicted: argmax(proba) };
    });
}

/** Epoch đầu tiên máy đoán đúng `label` và giữ đúng tới epoch cuối; null nếu cuối cùng vẫn sai. */
export function settledEpoch(guesses: readonly EpochGuess[], label: number): number | null {
  if (guesses.length === 0 || guesses.at(-1)!.predicted !== label) return null;
  let i = guesses.length - 1;
  while (i > 0 && guesses[i - 1]!.predicted === label) i--;
  return guesses[i]!.epoch;
}

export interface WeightChange {
  readonly index: number;
  readonly before: number;
  readonly after: number;
  readonly delta: number;
}

/** Các trọng số của lớp `cls` đổi nhiều nhất (theo |delta|) sau một bước học. */
export function topWeightChanges(before: SoftmaxParams, deltaRow: ArrayLike<number>, cls: number, count: number): WeightChange[] {
  if (deltaRow.length !== before.dim) throw new RangeError(`Hàng thay đổi dài ${deltaRow.length}, cần ${before.dim}`);
  if (!(Number.isInteger(cls) && cls >= 0 && cls < before.numClasses)) throw new RangeError(`Lớp ${cls} không tồn tại`);
  const offset = cls * before.dim;
  return Array.from({ length: before.dim }, (_, j) => {
    const w = before.weights[offset + j]!;
    const delta = deltaRow[j] as number;
    return { index: j, before: w, after: w + delta, delta };
  })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.index - b.index)
    .slice(0, Math.max(0, count));
}
