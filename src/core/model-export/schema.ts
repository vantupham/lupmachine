/**
 * Định dạng "gói mô hình LUP" (lup-model.json), phiên bản 1: mọi con số mô hình cần để dự đoán ở NGOÀI LUP Machine.
 * Tệp được kiểm bằng Zod khi nạp lại, kể cả kích thước các mảng có khớp nhau không, vì hàm dự đoán tin vào chúng.
 */
import { z } from 'zod';
import { AUDIO, FEATURE_LENGTH as AUDIO_FEATURE_LENGTH } from '@/core/audio/features';
import { keypointCount } from '@/core/pose/features';

export const MODEL_FORMAT = 'lup-model';
export const MODEL_FORMAT_VERSION = 1;

const MAX_CLASSES = 50;
const MAX_VOCABULARY = 200_000;
const MAX_FEATURES = 2_000;
const MAX_POINTS = 100_000;
const MAX_TREE_NODES = 10_000;
/** Cây của LUP sâu tối đa 20 tầng; giới hạn này chặn đệ quy quá sâu khi đọc tệp lạ. */
const MAX_TREE_DEPTH = 30;
/** Chuẩn hóa chia cho độ lệch chuẩn: quá nhỏ thì phép chia tràn số. */
const MIN_STD = 1e-12;

const finite = z.number().finite();
const vector = z.array(finite);
/** Chữ do người dùng đặt (tên lớp, tên cột…): không có ký tự điều khiển như xuống dòng, vì chúng còn được viết vào mã nguồn mẫu. */
export const UNSAFE_TEXT = /[\p{Cc}\p{Zl}\p{Zp}]/u;
const label = (max: number) => z.string().max(max).refine((s) => !UNSAFE_TEXT.test(s), 'không được chứa ký tự điều khiển (như xuống dòng)');

const headerShape = {
  format: z.literal(MODEL_FORMAT),
  formatVersion: z.literal(MODEL_FORMAT_VERSION),
  project: label(200),
  createdAt: z.string().max(40),
  appVersion: z.string().max(40),
  /** Tên lớp (phân loại); rỗng với bài toán hồi quy. */
  classNames: z.array(label(200)).max(MAX_CLASSES),
  /** Tên lớp không dấu, dùng khi gửi qua Serial. */
  classSlugs: z.array(z.string().regex(/^[a-z0-9_]{1,16}$/)).max(MAX_CLASSES),
  metrics: z
    .object({ metric: z.enum(['accuracy', 'r2']), train: finite.nullable(), test: finite.nullable() })
    .strict(),
};

const logisticSchema = z
  .object({ type: z.literal('logistic'), weights: z.array(vector).min(1).max(MAX_CLASSES), intercepts: vector.min(1).max(MAX_CLASSES) })
  .strict();

const naiveBayesSchema = z
  .object({ type: z.literal('naive-bayes'), alpha: z.number().positive(), classLogPrior: vector.max(MAX_CLASSES), featureLogProb: z.array(vector).max(MAX_CLASSES) })
  .strict();

const treeNodeSchema = z
  .object({
    id: z.number().int().min(0),
    depth: z.number().int().min(0).max(MAX_TREE_DEPTH),
    samples: z.number().int().min(1),
    counts: z.array(z.number().int().min(0)).max(MAX_CLASSES),
    impurity: finite,
    split: z
      .object({ feature: z.number().int().min(0), threshold: finite, left: z.number().int().min(0), right: z.number().int().min(0) })
      .strict()
      .nullable(),
  })
  .strict();

const knnSchema = (type: 'knn' | 'knn-regression') =>
  z
    .object({ type: z.literal(type), k: z.number().int().min(1).max(50), points: z.array(vector).min(1).max(MAX_POINTS), targets: vector.max(MAX_POINTS) })
    .strict();

const encoderSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('numeric'), name: label(60), mean: finite, std: z.number().min(MIN_STD).finite() }).strict(),
  z.object({ kind: z.literal('categorical'), name: label(60), categories: z.array(label(200)).min(1).max(20) }).strict(),
]);

export const textModelFileSchema = z
  .object({
    ...headerShape,
    kind: z.literal('text'),
    task: z.literal('classification'),
    /** Độ dài cụm từ tối đa (1 = âm tiết đơn, 2 = thêm cặp âm tiết…). */
    maxN: z.number().int().min(1).max(3),
    vocabulary: z.array(z.string().max(200)).max(MAX_VOCABULARY),
    /** Chỉ hồi quy logistic dùng (TF-IDF); Naive Bayes dùng số lần xuất hiện. */
    idf: vector.max(MAX_VOCABULARY).nullable(),
    model: z.discriminatedUnion('type', [naiveBayesSchema, logisticSchema]),
  })
  .strict();

export const tabularModelFileSchema = z
  .object({
    ...headerShape,
    kind: z.literal('tabular'),
    task: z.enum(['classification', 'regression']),
    target: label(60),
    columns: z.array(encoderSchema).min(1).max(40),
    model: z.discriminatedUnion('type', [
      z.object({ type: z.literal('tree'), criterion: z.enum(['gini', 'entropy']), nodes: z.array(treeNodeSchema).min(1).max(MAX_TREE_NODES) }).strict(),
      logisticSchema,
      knnSchema('knn'),
      z.object({ type: z.literal('linear'), weights: vector.max(MAX_FEATURES), intercept: finite }).strict(),
      knnSchema('knn-regression'),
    ]),
  })
  .strict();

/** Chuẩn hóa theo tập Huấn luyện: (giá trị − trung bình) / độ lệch chuẩn. */
const scalerShape = { mean: vector.max(MAX_FEATURES), std: z.array(z.number().min(MIN_STD).finite()).max(MAX_FEATURES) };

/** Hồi quy logistic dùng số đã chuẩn hóa; k-NN dùng số gốc (ví dụ dB của âm thanh), như trong Studio. */
const vectorModelSchema = z.discriminatedUnion('type', [logisticSchema, knnSchema('knn')]);

/** Cách biến âm thanh thành 160 con số: cố định theo LUP Machine (runtime chỉ hiểu đúng các giá trị này). */
const audioFeatureSchema = z
  .object({
    sampleRate: z.literal(AUDIO.sampleRate),
    clipSamples: z.literal(AUDIO.clipSamples),
    nFft: z.literal(AUDIO.nFft),
    winLength: z.literal(AUDIO.winLength),
    hopLength: z.literal(AUDIO.hopLength),
    nMels: z.literal(AUDIO.nMels),
    timeSegments: z.literal(AUDIO.timeSegments),
  })
  .strict();

export const audioModelFileSchema = z
  .object({
    ...headerShape,
    kind: z.literal('audio'),
    task: z.literal('classification'),
    audio: audioFeatureSchema,
    ...scalerShape,
    model: vectorModelSchema,
  })
  .strict();

/** Mô hình nhận dạng khớp mà Studio dùng: tọa độ khớp phải đến từ ĐÚNG mô hình này (thứ tự, ý nghĩa từng điểm). */
export const POSE_DETECTORS = { body: 'movenet-lightning-4', hand: 'hand-landmark-lite-1' } as const;

export const poseModelFileSchema = z
  .object({
    ...headerShape,
    kind: z.literal('pose'),
    task: z.literal('classification'),
    pose: z.enum(['body', 'hand']),
    detector: z.enum([POSE_DETECTORS.body, POSE_DETECTORS.hand]),
    ...scalerShape,
    model: vectorModelSchema,
  })
  .strict();

export type TextModelFile = z.infer<typeof textModelFileSchema>;
export type TabularModelFile = z.infer<typeof tabularModelFileSchema>;
export type AudioModelFile = z.infer<typeof audioModelFileSchema>;
export type PoseModelFile = z.infer<typeof poseModelFileSchema>;
export type ModelFile = TextModelFile | TabularModelFile | AudioModelFile | PoseModelFile;

const modelFileSchema = z.discriminatedUnion('kind', [textModelFileSchema, tabularModelFileSchema, audioModelFileSchema, poseModelFileSchema]);

/** Số đặc trưng sau khi mã hóa: cột số → 1, cột phân loại → mỗi giá trị một cột 0/1. */
export function encodedWidth(columns: TabularModelFile['columns']): number {
  return columns.reduce((n, c) => n + (c.kind === 'numeric' ? 1 : c.categories.length), 0);
}

/** Số hàng trọng số của hồi quy logistic: 2 lớp → 1 hàng, từ 3 lớp → mỗi lớp một hàng. */
export function logisticRows(numClasses: number): number {
  return numClasses === 2 ? 1 : numClasses;
}

function checkLogistic(model: { weights: readonly (readonly number[])[]; intercepts: readonly number[] }, numClasses: number, width: number): string | null {
  const rows = logisticRows(numClasses);
  if (model.weights.length !== rows || model.intercepts.length !== rows) return `hồi quy logistic cần ${rows} hàng trọng số`;
  if (model.weights.some((w) => w.length !== width)) return `mỗi hàng trọng số phải có ${width} số`;
  return null;
}

function checkPoints(points: readonly (readonly number[])[], targets: readonly number[], width: number, numClasses: number | null): string | null {
  if (points.length !== targets.length) return 'số điểm và số nhãn k-NN không bằng nhau';
  if (points.some((p) => p.length !== width)) return `mỗi điểm k-NN phải có ${width} số`;
  if (numClasses !== null && targets.some((t) => !Number.isInteger(t) || t < 0 || t >= numClasses)) return 'nhãn k-NN không hợp lệ';
  return null;
}

type TreeNodeFile = Extract<TabularModelFile['model'], { type: 'tree' }>['nodes'][number];

function checkTreeNode(node: TreeNodeFile, i: number, list: readonly TreeNodeFile[], numClasses: number, width: number): string | null {
  if (node.id !== i) return 'thứ tự nút cây không hợp lệ';
  if (node.counts.length !== numClasses) return `mỗi nút cây phải có ${numClasses} số đếm`;
  if (node.counts.reduce((a, b) => a + b, 0) !== node.samples) return 'số mẫu của nút cây không khớp số đếm';
  const s = node.split;
  if (s === null) return null;
  // Nút con luôn đứng SAU nút cha → không thể có vòng lặp.
  if (s.feature >= width || s.left <= i || s.right <= i || s.left >= list.length || s.right >= list.length || s.left === s.right) return 'nhánh cây không hợp lệ';
  const left = list[s.left] as TreeNodeFile;
  const right = list[s.right] as TreeNodeFile;
  if (left.depth !== node.depth + 1 || right.depth !== node.depth + 1) return 'độ sâu nút cây không hợp lệ';
  if (left.samples + right.samples !== node.samples) return 'số mẫu hai nhánh không cộng lại bằng nút cha';
  return null;
}

function checkTree(model: Extract<TabularModelFile['model'], { type: 'tree' }>, numClasses: number, width: number): string | null {
  const list = model.nodes;
  if ((list[0] as TreeNodeFile).depth !== 0) return 'gốc cây phải ở độ sâu 0';
  // Mỗi nút (trừ gốc) có đúng MỘT nút cha: đúng là cây, không phải đồ thị có nút dùng chung.
  const parents = new Array<number>(list.length).fill(0);
  for (const [i, node] of list.entries()) {
    const problem = checkTreeNode(node, i, list, numClasses, width);
    if (problem) return problem;
    if (node.split) {
      parents[node.split.left]! += 1;
      parents[node.split.right]! += 1;
    }
  }
  return parents.every((n, i) => n === (i === 0 ? 0 : 1)) ? null : 'cây có nút dùng chung hoặc nút thừa';
}

function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

function checkText(file: TextModelFile): string | null {
  const k = file.classNames.length;
  const v = file.vocabulary.length;
  if (hasDuplicates(file.vocabulary)) return 'bộ từ vựng có từ trùng';
  if (file.model.type === 'naive-bayes') {
    if (file.model.classLogPrior.length !== k || file.model.featureLogProb.length !== k) return `Naive Bayes cần đúng ${k} lớp`;
    if (file.model.featureLogProb.some((row) => row.length !== v)) return `mỗi lớp Naive Bayes phải có ${v} số`;
    return null;
  }
  if (file.idf === null || file.idf.length !== v) return `TF-IDF cần ${v} giá trị idf`;
  return checkLogistic(file.model, k, v);
}

function checkTabular(file: TabularModelFile): string | null {
  const k = file.classNames.length;
  const width = encodedWidth(file.columns);
  const isClassifier = file.task === 'classification';
  const model = file.model;
  if (isClassifier !== ['tree', 'logistic', 'knn'].includes(model.type)) return `mô hình ${model.type} không dùng cho bài toán ${file.task}`;
  if (hasDuplicates(file.columns.map((c) => c.name))) return 'có hai cột trùng tên';
  if (file.columns.some((c) => c.kind === 'categorical' && hasDuplicates(c.categories))) return 'một cột có giá trị phân loại trùng nhau';
  switch (model.type) {
    case 'tree':
      return checkTree(model, k, width);
    case 'logistic':
      return checkLogistic(model, k, width);
    case 'knn':
      return checkPoints(model.points, model.targets, width, k);
    case 'knn-regression':
      return checkPoints(model.points, model.targets, width, null);
    case 'linear':
      return model.weights.length === width ? null : `hồi quy tuyến tính cần ${width} hệ số`;
  }
}

/** Âm thanh, tư thế: chuẩn hóa + hồi quy logistic hoặc k-NN trên `width` con số. */
function checkVectorModel(file: AudioModelFile | PoseModelFile, width: number): string | null {
  if (file.mean.length !== width || file.std.length !== width) return `cần ${width} giá trị trung bình và độ lệch chuẩn`;
  const k = file.classNames.length;
  return file.model.type === 'logistic' ? checkLogistic(file.model, k, width) : checkPoints(file.model.points, file.model.targets, width, k);
}

function checkAudio(file: AudioModelFile): string | null {
  return checkVectorModel(file, AUDIO_FEATURE_LENGTH);
}

function checkPose(file: PoseModelFile): string | null {
  if (file.detector !== POSE_DETECTORS[file.pose]) return `tư thế "${file.pose}" cần mô hình nhận dạng ${POSE_DETECTORS[file.pose]}`;
  return checkVectorModel(file, keypointCount(file.pose) * 2);
}

const CHECKS: { readonly [K in ModelFile['kind']]: (file: Extract<ModelFile, { kind: K }>) => string | null } = {
  text: checkText,
  tabular: checkTabular,
  audio: checkAudio,
  pose: checkPose,
};

function checkBody(file: ModelFile): string | null {
  return (CHECKS[file.kind] as (f: ModelFile) => string | null)(file);
}

function checkHeader(file: ModelFile): string | null {
  if (file.classSlugs.length !== file.classNames.length) return 'số tên không dấu khác số lớp';
  if (hasDuplicates(file.classNames) || hasDuplicates(file.classSlugs)) return 'có hai lớp trùng tên';
  if (file.task === 'classification' && file.classNames.length < 2) return 'cần ít nhất 2 lớp';
  if (file.task === 'regression' && file.classNames.length > 0) return 'bài toán hồi quy không có lớp';
  return null;
}

export type ParseModelResult = { readonly ok: true; readonly model: ModelFile } | { readonly ok: false; readonly error: string };

/** Đọc và kiểm tra một tệp lup-model.json (đã parse JSON). Không bao giờ ném lỗi: trả về thông báo dễ hiểu. */
export function parseModelFile(input: unknown): ParseModelResult {
  if (typeof input === 'object' && input !== null) {
    const head = input as { format?: unknown; formatVersion?: unknown };
    if (head.format !== MODEL_FORMAT) return { ok: false, error: 'Đây không phải tệp mô hình LUP Machine' };
    if (head.formatVersion !== MODEL_FORMAT_VERSION) {
      return { ok: false, error: `Tệp mô hình phiên bản ${String(head.formatVersion)}, bản này chỉ đọc được phiên bản ${MODEL_FORMAT_VERSION}` };
    }
  }
  const parsed = modelFileSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Tệp mô hình bị hỏng (${issue ? `${issue.path.join('.') || 'gốc'}: ${issue.message}` : 'không rõ'})` };
  }
  const file = parsed.data;
  const problem = checkHeader(file) ?? checkBody(file);
  return problem ? { ok: false, error: `Tệp mô hình bị hỏng: ${problem}` } : { ok: true, model: file };
}
