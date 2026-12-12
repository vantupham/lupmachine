/**
 * Bước 4 (hồi quy logistic / tuyến tính): theo MỘT mẫu Huấn luyện thật để thấy điểm của nó
 * được cộng từ từng tích trọng số × đặc trưng, rồi thành xác suất (hay giá trị dự đoán). Các hàm thuần.
 */
import { logisticBase, logisticLeaning, predictLogisticProba, type LogisticIterate, type LogisticModel } from '@/core/algorithms/logistic-regression';
import { predictLinear, type LinearModel } from '@/core/algorithms/linear-regression';
import type { Vector } from '@/core/algorithms/knn';

export interface SampleTerm {
  readonly index: number;
  readonly x: number;
  readonly weight: number;
  readonly product: number;
}

/**
 * Các tích lớn nhất theo trị tuyệt đối; `count` ≥ số đặc trưng thì lấy hết (giữ thứ tự đặc trưng).
 * Khi chỉ lấy một phần thì bỏ các tích bằng 0 (vector thưa như câu: không hiện những từ câu không có).
 */
function topTerms(weights: readonly number[], x: Vector, count: number): SampleTerm[] {
  const all = weights.map((weight, index) => {
    const value = x[index] as number;
    return { index, x: value, weight, product: weight * value };
  });
  if (count >= all.length) return all;
  return all
    .filter((term) => term.product !== 0)
    .sort((a, b) => Math.abs(b.product) - Math.abs(a.product) || a.index - b.index)
    .slice(0, Math.max(0, count));
}

export interface LogisticSampleSteps {
  /** Tích x_j · (trọng số nghiêng về lớp đúng) lớn nhất. */
  readonly terms: readonly SampleTerm[];
  /** Phần không phụ thuộc đặc trưng (độ lệch). */
  readonly base: number;
  /** Điểm nghiêng về lớp đúng = base + Σ mọi tích (không chỉ các tích hiện ra). */
  readonly score: number;
  readonly proba: readonly number[];
}

/**
 * Điểm "nghiêng về lớp cls" của mẫu x: 2 lớp là logit ±(w·x + b); từ 3 lớp là điểm lớp cls trừ trung bình
 * điểm các lớp (logisticLeaning / logisticBase), để một số dương luôn có nghĩa "kéo về lớp đúng".
 */
export function logisticSampleSteps(model: LogisticModel, x: Vector, cls: number, count: number): LogisticSampleSteps {
  if (!(Number.isInteger(cls) && cls >= 0 && cls < model.numClasses)) throw new RangeError(`Lớp ${cls} không tồn tại`);
  const leaning = logisticLeaning(model, cls);
  if (leaning.length !== x.length) throw new RangeError(`Mẫu có ${x.length} đặc trưng, mô hình cần ${leaning.length}`);
  const base = logisticBase(model, cls);
  const score = leaning.reduce((s, w, j) => s + w * (x[j] as number), base);
  return { terms: topTerms(leaning, x, count), base, score, proba: predictLogisticProba(model, x) };
}

/** Xác suất lớp đúng của mẫu x sau mỗi vòng lặp L-BFGS. */
export function trueProbaByIteration(history: readonly LogisticIterate[], x: Vector, cls: number): number[] {
  return history.map((h) => predictLogisticProba(h.model, x)[cls] ?? 0);
}

export interface LinearSampleSteps {
  readonly terms: readonly SampleTerm[];
  readonly intercept: number;
  readonly prediction: number;
  readonly actual: number;
  /** Dự đoán − giá trị thật. */
  readonly error: number;
}

/** Hồi quy tuyến tính: ŷ = Σ w_j·x_j + b, so với giá trị thật của chính mẫu đó. */
export function linearSampleSteps(model: LinearModel, x: Vector, actual: number, count: number): LinearSampleSteps {
  if (model.weights.length !== x.length) throw new RangeError(`Mẫu có ${x.length} đặc trưng, mô hình cần ${model.weights.length}`);
  const prediction = predictLinear(model, x);
  return { terms: topTerms(model.weights, x, count), intercept: model.intercept, prediction, actual, error: prediction - actual };
}
