/**
 * Kiểm tra dùng chung cho mọi loại dữ liệu đã thành vector (bảng đã chuẩn hóa, phổ âm thanh,
 * khung xương, vector MobileNet…), dựa trên láng giềng gần nhất.
 */
import { countLabels } from './stats';

export type Distance = 'euclidean' | 'cosine';
/** Khoảng cách tự định nghĩa, cho điểm không phải vector dày (ví dụ tập âm tiết của câu). */
export type DistanceFn<T> = (a: T, b: T) => number;

function distanceOf<T>(distance: Distance | DistanceFn<T>): DistanceFn<T> {
  if (typeof distance === 'function') return distance;
  return (distance === 'cosine' ? cosineDistance : squaredEuclidean) as unknown as DistanceFn<T>;
}

function squaredEuclidean(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] as number) - (b[i] as number);
    s += d * d;
  }
  return s;
}

function cosineDistance(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += (a[i] as number) * (b[i] as number);
    na += (a[i] as number) ** 2;
    nb += (b[i] as number) ** 2;
  }
  return na === 0 || nb === 0 ? 1 : 1 - dot / Math.sqrt(na * nb);
}

/** k láng giềng gần nhất của mỗi điểm, không tính chính nó (bỏ-một-ra). Hòa khoảng cách: chỉ số nhỏ trước. */
export function nearestNeighbors<T = readonly number[]>(vectors: readonly T[], k: number, distance: Distance | DistanceFn<T> = 'euclidean'): number[][] {
  const dist = distanceOf(distance);
  const size = Math.min(k, vectors.length - 1);
  return vectors.map((v, i) => {
    // giữ k láng giềng tốt nhất (đã sắp), O(n·k) thay vì sắp cả n điểm
    const best: { j: number; d: number }[] = [];
    vectors.forEach((w, j) => {
      if (j === i) return;
      const d = dist(v, w);
      if (best.length === size && d >= (best[size - 1] as { d: number }).d) return;
      let at = best.length;
      while (at > 0 && (best[at - 1] as { d: number }).d > d) at--;
      best.splice(at, 0, { j, d });
      if (best.length > size) best.pop();
    });
    return best.map((x) => x.j);
  });
}

export interface LabelSuspect {
  readonly index: number;
  /** Lớp mà gần như mọi láng giềng cùng thuộc về. */
  readonly suggested: number;
  /** Số láng giềng thuộc lớp gợi ý (trên k). */
  readonly agree: number;
}

export interface LabelCheckOptions {
  readonly k: number;
  /** Cần ít nhất chừng này láng giềng cùng thuộc một lớp khác. */
  readonly minAgree: number;
  readonly distance?: Distance;
}

/**
 * Mẫu nghi gắn nhầm nhãn: gần như mọi láng giềng gần nhất cùng thuộc MỘT lớp khác.
 * Chỉ là nghi ngờ: mẫu nằm ở vùng giáp ranh hai lớp cũng có thể bị gọi tên.
 */
export function knnLabelSuspects(
  vectors: readonly (readonly number[])[],
  labels: readonly number[],
  { k, minAgree, distance = 'euclidean' }: LabelCheckOptions,
): LabelSuspect[] {
  const classCount = Math.max(0, ...labels) + 1;
  return nearestNeighbors(vectors, k, distance).flatMap((neighbors, index) => {
    const votes = countLabels(neighbors.map((j) => labels[j] as number), classCount);
    const top = votes.reduce((best, v, c) => (v > (votes[best] as number) ? c : best), 0);
    const agree = votes[top] as number;
    return top !== labels[index] && agree >= minAgree ? [{ index, suggested: top, agree }] : [];
  });
}

/**
 * Độ chính xác cân bằng khi đoán NHÓM (ví dụ Huấn luyện / Kiểm tra) của mỗi điểm từ k láng giềng gần nhất.
 * Hai nhóm giống nhau → quanh 0,5; khác nhau rõ → gần 1.
 */
export function groupGuessAccuracy<T = readonly number[]>(vectors: readonly T[], groups: readonly number[], k: number, distance: Distance | DistanceFn<T> = 'euclidean'): number {
  const groupCount = Math.max(0, ...groups) + 1;
  const correct = new Array<number>(groupCount).fill(0);
  const totals = countLabels(groups, groupCount);
  nearestNeighbors(vectors, k, distance).forEach((neighbors, i) => {
    const votes = countLabels(neighbors.map((j) => groups[j] as number), groupCount);
    // so theo tỉ lệ để nhóm lớn không thắng chỉ vì đông
    const scores = votes.map((v, g) => v / ((totals[g] as number) || 1));
    const guess = scores.reduce((best, s, g) => (s > (scores[best] as number) ? g : best), 0);
    if (guess === groups[i]) correct[guess] = (correct[guess] ?? 0) + 1;
  });
  const recalls = totals.flatMap((t, g) => (t > 0 ? [(correct[g] as number) / t] : []));
  return recalls.length === 0 ? 0 : recalls.reduce((a, b) => a + b, 0) / recalls.length;
}
