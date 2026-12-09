/**
 * "Phân tích lỗi" cho dự án ảnh. Hai nguồn số đo:
 * - số đo trên điểm ảnh (dấu vân tay 16 × 16, độ tương phản, độ sáng, độ sáng viền) — xem core/data/image-stats;
 * - vector MobileNet (1280 số) mà mô hình dùng, chuẩn hóa độ dài (khoảng cách Euclid ~ cosine).
 * Khác 4 loại kia: tập Huấn luyện / Kiểm tra do người dùng chọn, nên so được hai tập với nhau.
 */
import { MIN_HASH_CONTRAST, NEAR_DUPLICATE_MAX_BITS } from '@/core/data/deep-checks';
import { hammingDistance } from '@/core/data/image-stats';
import type { VectorData } from '@/core/ml/vector-classifier';
import { finding } from './class-checks';
import type { AuditEvidence, AuditFinding, AuditReport, AuditSkip } from './types';
import { auditVectors, evenSample, MAX_EVIDENCE, MAX_PAIRWISE_SAMPLES, type VectorAuditSample } from './vector-audit';
import { groupGuessAccuracy } from './vector-checks';

/** Ảnh quá tối: độ sáng trung bình (0–255) dưới mức này. Ảnh thật (flowers-3, beans-3) tối nhất 39. */
export const DARK_BRIGHTNESS = 30;
/** Ảnh cháy sáng: độ sáng trung bình trên mức này. Ảnh thật sáng nhất 234 (hoa cúc trắng chụp gần). */
export const BRIGHT_BRIGHTNESS = 240;
/** So tập Huấn luyện với tập Kiểm tra: cần chừng này ảnh Kiểm tra. */
export const MIN_TEST_IMAGES = 10;
export const SHIFT_K = 5;
/** Đoán đúng ảnh thuộc tập nào từ chừng này (độ chính xác cân bằng) là hai tập khác nhau rõ. */
export const SPLIT_GUESS = 0.75;
/** Ảnh Kiểm tra gần trùng ảnh Huấn luyện từ tỉ lệ này là lỗi nặng. */
export const LEAK_ERROR_RATIO = 0.1;
/** Đoán tập: mỗi tập lấy đều tối đa chừng này ảnh (so từng cặp trên 1280 số). */
export const SHIFT_MAX_PER_SET = 750;

export interface ImageMeasures {
  /** Dấu vân tay 16 × 16 (0/1). */
  readonly hash: ArrayLike<number>;
  /** Độ tương phản giữa các ô (gần 0: ảnh gần như một màu). */
  readonly contrast: number;
  /** Độ sáng trung bình cả ảnh (0–255). */
  readonly brightness: number;
  /** Độ sáng trung bình phần viền (nền). */
  readonly border: number;
}

export interface ImageAuditSample extends VectorAuditSample {
  readonly split: 'train' | 'test';
  /** null khi chưa đo được (ảnh hỏng). */
  readonly measures: ImageMeasures | null;
  /** Vector MobileNet; null khi chưa trích. */
  readonly vector: ArrayLike<number> | null;
}

export interface ImageAuditInput {
  /** Mọi ảnh thuộc một lớp còn tồn tại, theo thứ tự thêm vào. */
  readonly samples: readonly ImageAuditSample[];
  readonly classNames: readonly string[];
}

const sample = (id: string): AuditEvidence => ({ kind: 'sample', id });

function unit(vector: ArrayLike<number>): number[] {
  const values = Array.from(vector);
  const norm = Math.sqrt(values.reduce((s, v) => s + v * v, 0)) || 1;
  return values.map((v) => v / norm);
}

/** Dữ liệu vector theo đúng tập người dùng đã chọn; null khi chưa đủ 2 lớp có vector. */
function vectorData(samples: readonly ImageAuditSample[]): VectorData | null {
  const withVector = samples.filter((s) => s.vector !== null);
  const classNames = [...new Set(withVector.map((s) => s.label))];
  if (classNames.length < 2) return null;
  const split = (which: 'train' | 'test') => {
    const list = withVector.filter((s) => s.split === which);
    const xs = list.map((s) => unit(s.vector as ArrayLike<number>));
    return { ids: list.map((s) => s.id), raw: xs, xs, ys: list.map((s) => classNames.indexOf(s.label)) };
  };
  const dim = withVector[0]?.vector?.length ?? 0;
  return { classNames, mean: new Array<number>(dim).fill(0), std: new Array<number>(dim).fill(1), train: split('train'), test: split('test') };
}

function pixelFindings(samples: readonly ImageAuditSample[]): AuditFinding[] {
  const measured = samples.filter((s): s is ImageAuditSample & { measures: ImageMeasures } => s.measures !== null);
  const flat = measured.filter((s) => s.measures.contrast < MIN_HASH_CONTRAST);
  const dark = measured.filter((s) => s.measures.contrast >= MIN_HASH_CONTRAST && s.measures.brightness < DARK_BRIGHTNESS);
  const bright = measured.filter((s) => s.measures.contrast >= MIN_HASH_CONTRAST && s.measures.brightness > BRIGHT_BRIGHTNESS);
  const evidence = (list: readonly ImageAuditSample[]) => list.slice(0, MAX_EVIDENCE).map((s) => sample(s.id));
  return [
    ...(flat.length > 0 ? [finding('noise', 'flat-images', { count: flat.length }, evidence(flat))] : []),
    ...(dark.length > 0 ? [finding('noise', 'dark-images', { count: dark.length }, evidence(dark))] : []),
    ...(bright.length > 0 ? [finding('noise', 'bright-images', { count: bright.length }, evidence(bright))] : []),
  ];
}

/** Ảnh gần trùng theo dấu vân tay (đã đo trên ảnh thật, xem deep-checks): lặp trong một tập, khác lớp, hay lộ đề. */
function nearDuplicates(samples: readonly ImageAuditSample[]): AuditFinding[] {
  // dự án lớn: lấy đều theo thứ tự thêm, để ảnh thêm sau (thường là ảnh Kiểm tra) vẫn được so
  const pool = evenSample(samples.filter((s) => s.measures !== null && s.measures.contrast >= MIN_HASH_CONTRAST), MAX_PAIRWISE_SAMPLES);
  const repeated: ImageAuditSample[] = [];
  const conflicts: (readonly [AuditEvidence, AuditEvidence])[] = [];
  const leaked: AuditEvidence[] = [];
  // hai tập đếm riêng: ảnh Kiểm tra vừa lặp trong tập vừa trùng ảnh Huấn luyện vẫn phải tính là rò rỉ
  const repeatedIds = new Set<string>();
  const leakedTestIds = new Set<string>();
  for (let i = 0; i < pool.length; i++) {
    const a = pool[i] as ImageAuditSample;
    for (let j = i + 1; j < pool.length; j++) {
      const b = pool[j] as ImageAuditSample;
      if (hammingDistance((a.measures as ImageMeasures).hash, (b.measures as ImageMeasures).hash) > NEAR_DUPLICATE_MAX_BITS) continue;
      if (a.label !== b.label) conflicts.push([sample(a.id), sample(b.id)]);
      else if (a.split !== b.split) {
        const [train, test] = a.split === 'train' ? [a, b] : [b, a];
        if (!leakedTestIds.has(test.id)) leaked.push({ kind: 'pair', a: train.id, b: test.id });
        leakedTestIds.add(test.id);
      } else if (!repeatedIds.has(b.id)) {
        repeated.push(b);
        repeatedIds.add(b.id);
      }
    }
  }
  const testCount = samples.filter((s) => s.split === 'test').length;
  return [
    ...(repeated.length > 0 ? [finding('noise', 'repeated-images', { count: repeated.length }, repeated.slice(0, MAX_EVIDENCE).map((s) => sample(s.id)))] : []),
    ...(conflicts.length > 0 ? [finding('label', 'conflict-images', { count: conflicts.length }, conflicts.slice(0, Math.floor(MAX_EVIDENCE / 2)).flat(), 'error')] : []),
    ...(leaked.length > 0
      ? [finding('leak', 'duplicate-images-across', { count: leaked.length, test: testCount }, leaked.slice(0, MAX_EVIDENCE), testCount > 0 && leaked.length / testCount >= LEAK_ERROR_RATIO ? 'error' : 'warn')]
      : []),
  ];
}

/** Ảnh tự chọn tập: máy có phân biệt được ảnh Huấn luyện với ảnh Kiểm tra không (khác chỗ chụp, khác ánh sáng…). */
function splitShift(data: VectorData): { findings: AuditFinding[]; skip?: AuditSkip } {
  if (data.test.ids.length < MIN_TEST_IMAGES) return { findings: [], skip: { category: 'shift', reason: 'few-test', params: { minimum: MIN_TEST_IMAGES } } };
  const train = evenSample(data.train.xs, SHIFT_MAX_PER_SET);
  const test = evenSample(data.test.xs, SHIFT_MAX_PER_SET);
  const xs = [...train, ...test];
  const groups = [...train.map(() => 0), ...test.map(() => 1)];
  const score = groupGuessAccuracy(xs, groups, SHIFT_K, 'cosine');
  return { findings: score >= SPLIT_GUESS ? [finding('shift', 'split-differs', { percent: Math.round(score * 100) })] : [] };
}

export function auditImage({ samples, classNames }: ImageAuditInput): AuditReport {
  const data = vectorData(samples);
  const measures = new Map(samples.map((s) => [s.id, s.measures]));
  const shift = data ? splitShift(data) : null;
  return auditVectors({
    samples,
    classNames,
    data,
    recordFindings: [...pixelFindings(samples), ...nearDuplicates(samples), ...(shift?.findings ?? [])],
    cues: [{ code: 'background', valueOf: (id) => measures.get(id)?.border ?? null }],
    checkDrift: false,
    checkCopies: false,
    recordSkips: shift?.skip ? [shift.skip] : [],
  });
}
