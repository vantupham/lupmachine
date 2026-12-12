/** Bước 4 với Naive Bayes: đếm từ theo lớp, làm trơn, rồi cộng log xác suất của một câu. */
import type { NaiveBayesModel } from '@/core/text/naive-bayes';

export interface CountTable {
  /** counts[i][lớp]: số lần từ thứ i (trong danh sách đang xem) xuất hiện ở các câu của lớp. */
  readonly counts: readonly (readonly number[])[];
  /** Tổng số từ (mọi từ trong bộ từ vựng) của mỗi lớp. */
  readonly totals: readonly number[];
}

/** Tổng số từ của từng câu (tính một lần, để kéo thanh đọc câu không phải cộng lại cả hàng). */
export function rowSums(rows: readonly (readonly number[])[]): number[] {
  return rows.map((row) => row.reduce((s, v) => s + v, 0));
}

/**
 * Đếm sau khi đọc `upto` câu Huấn luyện đầu tiên, chỉ cho các từ `words` (tổng thì tính mọi từ).
 * `sums` là `rowSums(rows)` đã tính sẵn.
 */
export function countTable(
  rows: readonly (readonly number[])[],
  ys: readonly number[],
  numClasses: number,
  words: readonly number[],
  upto: number,
  sums: readonly number[] = rowSums(rows),
): CountTable {
  const counts = words.map(() => new Array<number>(numClasses).fill(0));
  const totals = new Array<number>(numClasses).fill(0);
  const end = Math.max(0, Math.min(upto, rows.length));
  for (let n = 0; n < end; n++) {
    const row = rows[n] as readonly number[];
    const c = ys[n] as number;
    totals[c] = (totals[c] as number) + (sums[n] as number);
    words.forEach((j, i) => {
      const line = counts[i] as number[];
      line[c] = (line[c] as number) + (row[j] ?? 0);
    });
  }
  return { counts, totals };
}

/** `n` từ xuất hiện nhiều nhất trong mọi câu Huấn luyện (hòa thì từ đứng trước). */
export function frequentWords(rows: readonly (readonly number[])[], n: number): number[] {
  const dim = rows[0]?.length ?? 0;
  const sums = new Array<number>(dim).fill(0);
  for (const row of rows) row.forEach((v, j) => (sums[j] = (sums[j] as number) + v));
  return sums
    .map((sum, index) => ({ sum, index }))
    .filter((w) => w.sum > 0)
    .sort((a, b) => b.sum - a.sum || a.index - b.index)
    .slice(0, n)
    .map((w) => w.index);
}

export interface SmoothedProb {
  readonly count: number;
  readonly total: number;
  /** (đếm + α) ÷ (tổng + α·số từ). */
  readonly prob: number;
}

/** P(từ | lớp) đã làm trơn, từ số đếm thật. */
export function smoothedProb(count: number, total: number, alpha: number, vocabSize: number): SmoothedProb {
  return { count, total, prob: (count + alpha) / (total + alpha * vocabSize) };
}

export interface SentenceWord {
  readonly index: number;
  /** Số lần từ có trong câu. */
  readonly count: number;
  /** count × log P(từ | lớp) cho mỗi lớp. */
  readonly parts: readonly number[];
}

export interface SentenceScore {
  /** Các từ hiện ra (những từ phân biệt các lớp nhiều nhất), theo thứ tự trong bộ từ vựng. */
  readonly words: readonly SentenceWord[];
  /** Phần của các từ không hiện, mỗi lớp. */
  readonly rest: readonly number[];
  readonly prior: readonly number[];
  /** log P(lớp) + Σ count × log P(từ | lớp): đúng bằng điểm của mô hình. */
  readonly totals: readonly number[];
  readonly winner: number;
}

/** Cộng log xác suất của từng từ trong câu cho mỗi lớp. */
export function sentenceScore(model: NaiveBayesModel, counts: readonly number[], count: number): SentenceScore {
  const k = model.classLogPrior.length;
  const all: SentenceWord[] = [];
  counts.forEach((n, index) => {
    if (n === 0) return;
    all.push({ index, count: n, parts: model.featureLogProb.map((row) => n * (row[index] as number)) });
  });
  const spread = (w: SentenceWord) => Math.max(...w.parts) - Math.min(...w.parts);
  const shown =
    all.length <= count
      ? all
      : [...all]
          .sort((a, b) => spread(b) - spread(a) || a.index - b.index)
          .slice(0, count)
          .sort((a, b) => a.index - b.index);
  const sumParts = (list: readonly SentenceWord[], c: number) => list.reduce((s, w) => s + (w.parts[c] as number), 0);
  const prior = model.classLogPrior;
  const totals = Array.from({ length: k }, (_, c) => (prior[c] as number) + sumParts(all, c));
  const rest = Array.from({ length: k }, (_, c) => sumParts(all, c) - sumParts(shown, c));
  let winner = 0;
  for (let c = 1; c < k; c++) if ((totals[c] as number) > (totals[winner] as number)) winner = c;
  return { words: shown, rest, prior, totals, winner };
}
