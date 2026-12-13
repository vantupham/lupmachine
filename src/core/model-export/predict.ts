/**
 * Dự đoán từ một tệp lup-model.json — dùng lại ĐÚNG các hàm của LUP Machine (tách từ, TF-IDF, Naive Bayes,
 * hồi quy logistic, cây, k-NN), nên kết quả trùng khớp với Studio. Thư viện lup-runtime.js được dựng từ tệp này.
 */
import { knnClassify, knnRegress } from '@/core/algorithms/knn';
import { audioFeatures, fitClip } from '@/core/audio/features';
import type { Keypoint } from '@/core/pose/keypoints';
import { keypointCount, poseFeatures } from '@/core/pose/features';
import { predictLinear } from '@/core/algorithms/linear-regression';
import { predictLogisticProba, type LogisticModel } from '@/core/algorithms/logistic-regression';
import { predictTree } from '@/core/algorithms/decision-tree';
import { isMissing, parseNumber } from '@/core/tabular/columns';
import { encodeCells } from '@/core/tabular/prepare';
import { predictNaiveBayesProba } from '@/core/text/naive-bayes';
import { termsOf, tfidfVector } from '@/core/text/vectorize';
import type { AudioModelFile, ModelFile, PoseModelFile, TabularModelFile, TextModelFile } from './schema';

export interface ClassPrediction {
  /** Tên lớp, ví dụ "Tay trái". */
  readonly label: string;
  /** Tên không dấu, ví dụ "tay_trai" (để gửi qua Serial). */
  readonly slug: string;
  readonly index: number;
  /** Xác suất (hoặc tỉ lệ phiếu với k-NN) của từng lớp, theo thứ tự classNames. */
  readonly probabilities: readonly number[];
}

export interface ValuePrediction {
  readonly value: number;
}

export type Prediction = ClassPrediction | ValuePrediction;

/** Một dòng dữ liệu bảng: tên cột → giá trị. */
export type TabularInput = Readonly<Record<string, string | number>>;

function toLogistic(model: { weights: readonly (readonly number[])[]; intercepts: readonly number[] }, numClasses: number): LogisticModel {
  return { numClasses, weights: model.weights, intercepts: model.intercepts, converged: true };
}

const TOO_LARGE = 'Giá trị quá lớn, mô hình không tính được (số tràn)';

function classResult(file: ModelFile, probabilities: readonly number[], index = probabilities.indexOf(Math.max(...probabilities))): ClassPrediction {
  if (!probabilities.every(Number.isFinite) || index < 0) throw new RangeError(TOO_LARGE);
  return { label: file.classNames[index] as string, slug: file.classSlugs[index] as string, index, probabilities };
}

function valueResult(value: number): ValuePrediction {
  if (!Number.isFinite(value)) throw new RangeError(TOO_LARGE);
  return { value };
}

function countVector(vocabulary: ReadonlyMap<string, number>, size: number, terms: readonly string[]): number[] {
  const v = new Array<number>(size).fill(0);
  for (const t of terms) {
    const i = vocabulary.get(t);
    if (i !== undefined) v[i]! += 1;
  }
  return v;
}

export interface TextPredictor {
  readonly file: TextModelFile;
  predict(text: string): ClassPrediction;
}

export function createTextPredictor(file: TextModelFile): TextPredictor {
  const index = new Map(file.vocabulary.map((t, i) => [t, i]));
  const k = file.classNames.length;
  return {
    file,
    predict(text) {
      if (typeof text !== 'string') throw new TypeError('Cần một câu (chuỗi chữ) để dự đoán');
      const counts = countVector(index, file.vocabulary.length, termsOf(text, file.maxN));
      const proba =
        file.model.type === 'naive-bayes'
          ? predictNaiveBayesProba(file.model, counts)
          : predictLogisticProba(toLogistic(file.model, k), tfidfVector(counts, file.idf ?? []));
      return classResult(file, proba);
    },
  };
}

export interface TabularPredictor {
  readonly file: TabularModelFile;
  predict(row: TabularInput): Prediction;
}

/** Ô của từng cột theo thứ tự mô hình; báo rõ cột nào thiếu hoặc sai. */
function rowCells(file: TabularModelFile, row: TabularInput): string[] {
  if (typeof row !== 'object' || row === null) throw new TypeError('Cần một dòng dữ liệu dạng { "tên cột": giá trị }');
  return file.columns.map((col) => {
    const value = row[col.name];
    const cell = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : typeof value === 'string' ? value : '';
    if (isMissing(cell)) throw new RangeError(`Thiếu giá trị ở cột "${col.name}"`);
    if (col.kind === 'numeric' && parseNumber(cell) === null) throw new RangeError(`Cột "${col.name}" cần một con số, nhận được "${cell}"`);
    return cell;
  });
}

export function createTabularPredictor(file: TabularModelFile): TabularPredictor {
  const k = file.classNames.length;
  return {
    file,
    predict(row) {
      const cells = rowCells(file, row);
      // rowCells đã kiểm từng ô nên encodeCells luôn thành công
      const encoded = encodeCells(file.columns, cells) as { raw: number[]; scaled: number[] };
      if (!encoded.scaled.every(Number.isFinite)) throw new RangeError(TOO_LARGE);
      const model = file.model;
      switch (model.type) {
        case 'tree': {
          const p = predictTree({ numClasses: k, numFeatures: encoded.raw.length, criterion: model.criterion, nodes: model.nodes }, encoded.raw);
          return classResult(file, p.proba, p.label);
        }
        case 'logistic':
          return classResult(file, predictLogisticProba(toLogistic(model, k), encoded.scaled));
        case 'knn': {
          const r = knnClassify(model.points, model.targets, k, encoded.scaled, model.k);
          return classResult(file, r.votes.map((v) => v / r.neighbors.length), r.label);
        }
        case 'linear':
          return valueResult(predictLinear(model, encoded.raw));
        case 'knn-regression':
          return valueResult(knnRegress(model.points, model.targets, encoded.scaled, model.k).value);
      }
    },
  };
}

export interface AudioPredictor {
  readonly file: AudioModelFile;
  /** Âm thanh một kênh, 16 kHz, giá trị −1…1 (dài ngắn tùy ý): tự lấy đúng 1 giây như Studio. */
  predict(samples: ArrayLike<number>): ClassPrediction;
  /** 160 con số (dB) đã tính sẵn: [đoạn thời gian][dải mel]. */
  predictFeatures(features: ArrayLike<number>): ClassPrediction;
}

function toSamples(samples: ArrayLike<number>): Float32Array {
  if (samples === null || typeof samples !== 'object' || typeof samples.length !== 'number' || samples.length === 0) {
    throw new TypeError('Cần một đoạn âm thanh: mảng số (một kênh, 16 kHz, giá trị từ −1 đến 1)');
  }
  const out = Float32Array.from(samples);
  if (!out.every(Number.isFinite)) throw new RangeError('Đoạn âm thanh có giá trị không phải số');
  return out;
}

/** Âm thanh, tư thế: hồi quy logistic trên số đã chuẩn hóa, k-NN trên số gốc — giống predictVector của Studio. */
function vectorPredictor(file: AudioModelFile | PoseModelFile): (features: ArrayLike<number>) => ClassPrediction {
  const k = file.classNames.length;
  return (features) => {
    const raw = Array.from(features, Number);
    if (raw.length !== file.mean.length || !raw.every(Number.isFinite)) throw new RangeError(`Cần đúng ${file.mean.length} con số đặc trưng`);
    const model = file.model;
    if (model.type === 'logistic') {
      const scaled = raw.map((v, j) => (v - (file.mean[j] as number)) / (file.std[j] as number));
      return classResult(file, predictLogisticProba(toLogistic(model, k), scaled));
    }
    // k-NN so khoảng cách trên số gốc (dB, tọa độ đã chuẩn hóa theo cơ thể), giống Studio
    const r = knnClassify(model.points, model.targets, k, raw, model.k);
    return classResult(file, r.votes.map((v) => v / r.neighbors.length), r.label);
  };
}

export function createAudioPredictor(file: AudioModelFile): AudioPredictor {
  const predictFeatures = vectorPredictor(file);
  return {
    file,
    predictFeatures,
    predict: (samples) => predictFeatures(audioFeatures(fitClip(toSamples(samples)))),
  };
}

export interface PosePredictor {
  readonly file: PoseModelFile;
  /** Tọa độ khớp theo pixel {x, y, score} do đúng mô hình nhận dạng (file.detector) trả về, đủ 17 (cơ thể) hoặc 21 (bàn tay) điểm. */
  predict(keypoints: readonly Keypoint[]): ClassPrediction;
  /** Tọa độ đã chuẩn hóa [x0, y0, x1, y1, …]. */
  predictFeatures(features: ArrayLike<number>): ClassPrediction;
}

const UNCLEAR_POSE = {
  body: 'Không thấy rõ hai vai và hai hông: hãy đứng lùi ra cho camera thấy cả nửa người',
  hand: 'Không thấy rõ cổ tay và gốc ngón giữa: hãy đặt cả bàn tay vào khung',
} as const;

function toKeypoints(file: PoseModelFile, keypoints: readonly Keypoint[]): Keypoint[] {
  const count = keypointCount(file.pose);
  if (!Array.isArray(keypoints) || keypoints.length !== count) throw new TypeError(`Cần đúng ${count} khớp dạng { x, y, score }`);
  return keypoints.map((p: unknown) => {
    const { x, y, score } = (p ?? {}) as Partial<Keypoint>;
    if (![x, y, score].every((v) => typeof v === 'number' && Number.isFinite(v))) throw new TypeError('Mỗi khớp cần ba con số x, y, score');
    return { x: x as number, y: y as number, score: score as number };
  });
}

export function createPosePredictor(file: PoseModelFile): PosePredictor {
  const predictFeatures = vectorPredictor(file);
  return {
    file,
    predictFeatures,
    predict(keypoints) {
      const features = poseFeatures(file.pose, toKeypoints(file, keypoints));
      if (!features) throw new RangeError(UNCLEAR_POSE[file.pose]);
      return predictFeatures(features);
    },
  };
}
