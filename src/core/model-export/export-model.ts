/**
 * Chuyển mô hình ĐANG HIỂN THỊ trong Studio thành nội dung lup-model.json.
 * Chỉ chép tham số; không chép câu, dòng hay tệp gốc — trừ k-NN, vốn "là" tập Huấn luyện (đã mã hóa).
 */
import { AUDIO } from '@/core/audio/features';
import { evaluateVectors, type TrainedVectorModel, type VectorData } from '@/core/ml/vector-classifier';
import type { PreparedData } from '@/core/tabular/prepare';
import { evaluateTabular, type TrainedModel } from '@/core/tabular/models';
import { evaluateText, type TextData, type TrainedText } from '@/core/text/text-model';
import { classSlugs } from './class-slug';
import type { PoseKind } from '@/core/pose/features';
import { MODEL_FORMAT, MODEL_FORMAT_VERSION, parseModelFile, POSE_DETECTORS, type AudioModelFile, type ModelFile, type PoseModelFile, type TabularModelFile, type TextModelFile } from './schema';

export interface ExportMeta {
  readonly project: string;
  readonly appVersion: string;
  /** Thời điểm xuất (ISO 8601). */
  readonly createdAt: string;
}

type Header = Pick<TextModelFile, 'format' | 'formatVersion' | 'project' | 'createdAt' | 'appVersion' | 'classNames' | 'classSlugs'>;

function header(meta: ExportMeta, classNames: readonly string[]): Header {
  return {
    format: MODEL_FORMAT,
    formatVersion: MODEL_FORMAT_VERSION,
    project: meta.project.slice(0, 200),
    createdAt: meta.createdAt,
    appVersion: meta.appVersion,
    classNames: [...classNames],
    classSlugs: classSlugs(classNames),
  };
}

/** Kiểm lại tệp vừa dựng bằng chính bước đọc tệp, để không bao giờ xuất ra tệp mà lúc nạp lại bị từ chối. */
function checked<T extends ModelFile>(file: T): T {
  const result = parseModelFile(JSON.parse(JSON.stringify(file)));
  if (!result.ok) throw new Error(`Không xuất được mô hình: ${result.error.replace(/^Tệp mô hình bị hỏng:? ?/, '')}`);
  return file;
}

const copyRows = (rows: readonly (readonly number[])[]): number[][] => rows.map((r) => [...r]);

export function exportTextModel(data: TextData, trained: TrainedText, meta: ExportMeta): TextModelFile {
  const evaluation = evaluateText(trained, data);
  const model: TextModelFile['model'] =
    trained.kind === 'naive-bayes'
      ? { type: 'naive-bayes', alpha: trained.model.alpha, classLogPrior: [...trained.model.classLogPrior], featureLogProb: copyRows(trained.model.featureLogProb) }
      : { type: 'logistic', weights: copyRows(trained.model.weights), intercepts: [...trained.model.intercepts] };
  return checked<TextModelFile>({
    ...header(meta, data.classNames),
    metrics: { metric: 'accuracy', train: evaluation.trainAccuracy, test: evaluation.testAccuracy },
    kind: 'text',
    task: 'classification',
    maxN: data.maxN,
    vocabulary: [...data.vocab.terms],
    idf: trained.kind === 'logistic' ? [...data.idf] : null,
    model,
  });
}

function tabularModel(trained: TrainedModel): TabularModelFile['model'] {
  switch (trained.kind) {
    case 'tree':
      return { type: 'tree', criterion: trained.tree.criterion, nodes: trained.tree.nodes.map((n) => ({ ...n, counts: [...n.counts], split: n.split && { ...n.split } })) };
    case 'logistic':
      return { type: 'logistic', weights: copyRows(trained.model.weights), intercepts: [...trained.model.intercepts] };
    case 'knn':
      return { type: 'knn', k: trained.k, points: copyRows(trained.train.scaled), targets: [...trained.train.y] };
    case 'linear':
      return { type: 'linear', weights: [...trained.model.weights], intercept: trained.model.intercept };
    case 'knn-regression':
      return { type: 'knn-regression', k: trained.k, points: copyRows(trained.train.scaled), targets: [...trained.train.y] };
  }
}

export function exportTabularModel(data: PreparedData, trained: TrainedModel, meta: ExportMeta): TabularModelFile {
  const evaluation = evaluateTabular(trained, data);
  const metrics: TabularModelFile['metrics'] =
    evaluation.task === 'classification'
      ? { metric: 'accuracy', train: evaluation.train.accuracy, test: evaluation.test.accuracy }
      : { metric: 'r2', train: evaluation.train.r2, test: evaluation.test.r2 };
  return checked<TabularModelFile>({
    ...header(meta, data.task === 'classification' ? data.classNames : []),
    metrics,
    kind: 'tabular',
    task: data.task,
    target: data.target,
    columns: data.encoders.map((e) => (e.kind === 'numeric' ? { ...e } : { ...e, categories: [...e.categories] })),
    model: tabularModel(trained),
  });
}

function vectorModel(trained: TrainedVectorModel): AudioModelFile['model'] {
  return trained.kind === 'logistic'
    ? { type: 'logistic', weights: copyRows(trained.model.weights), intercepts: [...trained.model.intercepts] }
    : { type: 'knn', k: trained.k, points: copyRows(trained.train.raw), targets: [...trained.train.ys] };
}

export function exportAudioModel(data: VectorData, trained: TrainedVectorModel, meta: ExportMeta): AudioModelFile {
  const evaluation = evaluateVectors(trained, data);
  return checked<AudioModelFile>({
    ...header(meta, data.classNames),
    metrics: { metric: 'accuracy', train: evaluation.trainAccuracy, test: evaluation.testAccuracy },
    kind: 'audio',
    task: 'classification',
    audio: { ...AUDIO },
    mean: [...data.mean],
    std: [...data.std],
    model: vectorModel(trained),
  });
}

export function exportPoseModel(pose: PoseKind, data: VectorData, trained: TrainedVectorModel, meta: ExportMeta): PoseModelFile {
  const evaluation = evaluateVectors(trained, data);
  return checked<PoseModelFile>({
    ...header(meta, data.classNames),
    metrics: { metric: 'accuracy', train: evaluation.trainAccuracy, test: evaluation.testAccuracy },
    kind: 'pose',
    task: 'classification',
    pose,
    detector: POSE_DETECTORS[pose],
    mean: [...data.mean],
    std: [...data.std],
    model: vectorModel(trained),
  });
}

/** Có chứa dữ liệu Huấn luyện (đã mã hóa) trong tệp không: cần cảnh báo người xuất. */
export function containsTrainingData(file: ModelFile): boolean {
  return file.kind !== 'text' && (file.model.type === 'knn' || file.model.type === 'knn-regression');
}
