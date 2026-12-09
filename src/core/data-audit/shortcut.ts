/**
 * Một đặc điểm đơn lẻ đoán nhãn tốt đến đâu: dùng để tìm "tín hiệu giả" và "cột lộ đáp án".
 */
import { countLabels, pearson } from './stats';

/** Số khoảng chia khi chấm một cột số. */
export const NUMERIC_BINS = 10;

/** Gom các giá trị `ys` theo khóa tương ứng (mảng mới, không đổi đầu vào). */
function groupBy<K>(keys: readonly K[], ys: readonly number[]): Map<K, number[]> {
  const out = new Map<K, number[]>();
  keys.forEach((key, i) => {
    const list = out.get(key);
    if (list) list.push(ys[i] as number);
    else out.set(key, [ys[i] as number]);
  });
  return out;
}

/** Độ chính xác khi mỗi nhóm (giá trị) đoán bằng nhãn đông nhất của nhóm đó. */
function majorityAccuracy(groups: readonly (string | number)[], labels: readonly number[], classCount: number): number {
  const byGroup = groupBy(groups, labels);
  let correct = 0;
  for (const members of byGroup.values()) correct += Math.max(...countLabels(members, classCount));
  return labels.length === 0 ? 0 : correct / labels.length;
}

/**
 * Chia giá trị số thành `bins` khoảng có số phần tử gần bằng nhau; các giá trị bằng nhau luôn chung khoảng.
 * Trả về số khoảng của từng phần tử.
 */
export function equalCountBins(values: readonly number[], bins = NUMERIC_BINS): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const firstRank = new Map<number, number>();
  order.forEach(({ v }, rank) => {
    if (!firstRank.has(v)) firstRank.set(v, rank);
  });
  return values.map((v) => Math.floor(((firstRank.get(v) as number) * bins) / values.length));
}

/** Độ chính xác (0–1) khi đoán lớp chỉ từ một cột số, chia thành NUMERIC_BINS khoảng. */
export function numericFeatureAccuracy(values: readonly number[], labels: readonly number[], classCount: number): number {
  return majorityAccuracy(equalCountBins(values), labels, classCount);
}

/** Độ chính xác (0–1) khi đoán lớp chỉ từ một cột phân loại (mỗi giá trị → lớp đông nhất). */
export function categoricalFeatureAccuracy(values: readonly string[], labels: readonly number[], classCount: number): number {
  return majorityAccuracy(values, labels, classCount);
}

/** Độ mạnh liên hệ (0–1) giữa một cột số và giá trị cần dự đoán (hồi quy): |r| Pearson. */
export function numericFeatureStrength(values: readonly number[], targets: readonly number[]): number {
  return Math.abs(pearson(values, targets));
}

/**
 * Độ mạnh liên hệ (0–1) giữa một cột phân loại và giá trị cần dự đoán: tỉ số tương quan η
 * (phần biến thiên giải thích được bằng trung bình từng nhóm, lấy căn).
 */
export function categoricalFeatureStrength(values: readonly string[], targets: readonly number[]): number {
  const n = targets.length;
  if (n === 0) return 0;
  const mean = targets.reduce((a, b) => a + b, 0) / n;
  const total = targets.reduce((s, y) => s + (y - mean) ** 2, 0);
  if (total === 0) return 0;
  const groups = groupBy(values, targets);
  let between = 0;
  for (const ys of groups.values()) {
    const m = ys.reduce((a, b) => a + b, 0) / ys.length;
    between += ys.length * (m - mean) ** 2;
  }
  return Math.sqrt(between / total);
}
