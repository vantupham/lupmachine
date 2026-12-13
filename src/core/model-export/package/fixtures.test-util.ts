/** Mô hình mẫu dùng chung cho các kiểm thử gói mô hình (huấn luyện trên dữ liệu mẫu có sẵn của LUP). */
import topicsCsv from '@/content/text/chu-de.csv?raw';
import canteenCsv from '@/content/text/can-tin.csv?raw';
import irisCsv from '@/content/tabular/iris.csv?raw';
import penguinsCsv from '@/content/tabular/penguins.csv?raw';
import { parseCsv, type ParsedTable } from '@/core/tabular/csv';
import { summarizeColumns } from '@/core/tabular/columns';
import { prepareData, type PreparedData, type PrepareOptions } from '@/core/tabular/prepare';
import { DEFAULT_MODEL_SETTINGS, trainTabular } from '@/core/tabular/models';
import { prepareText, trainText, type TextData, type TextModelKind } from '@/core/text/text-model';
import type { TabularModelKind } from '@/storage/schemas/tabular';
import { audioFeatures, fitClip } from '@/core/audio/features';
import { SOUND_KINDS, soundDataset } from '@/core/audio/synthetic-sounds';
import { prepareVectors, trainVectorModel, type TrainedVectorModel, type VectorData, type VectorModelKind } from '@/core/ml/vector-classifier';
import { poseFeatures, type PoseKind } from '@/core/pose/features';
import type { Keypoint } from '@/core/pose/keypoints';
import { BODY_POSES, HAND_POSES, poseDataset } from '@/core/pose/synthetic-poses';
import { exportAudioModel, exportPoseModel, exportTabularModel, exportTextModel } from '../export-model';
import type { TabularInput } from '../predict';
import type { AudioModelFile, PoseModelFile, TabularModelFile, TextModelFile } from '../schema';

export const META = { project: 'Phân loại thử', appVersion: '0.1.0', createdAt: '2026-12-13T00:00:00.000Z' };

function table(csv: string): ParsedTable {
  const r = parseCsv(csv);
  if (!r.ok) throw new Error(r.error);
  return r.table;
}

function textData(csv: string, maxN: number): { data: TextData; sentences: string[] } {
  const rows = table(csv).rows;
  const r = prepareText(rows.map(([label, text]) => ({ label: label!, text: text! })), { testRatio: 0.25, seed: 3, maxN });
  if (!r.ok) throw new Error(r.error.code);
  return { data: r.data, sentences: rows.map((row) => row[1] as string) };
}

export function textModel(kind: TextModelKind, which: 'topics' | 'canteen' = 'topics'): { file: TextModelFile; inputs: string[] } {
  const { data, sentences } = which === 'topics' ? textData(topicsCsv, 1) : textData(canteenCsv, 2);
  return { file: exportTextModel(data, trainText(data, { kind, alpha: 0.5, c: 10 }), META), inputs: [...sentences, 'câu lạ hoắc xyz', ''] };
}

function tabularData(csv: string, options: Omit<PrepareOptions, 'testRatio' | 'seed'>): { data: PreparedData; rows: TabularInput[] } {
  const t = table(csv);
  const r = prepareData(t, summarizeColumns(t), { ...options, testRatio: 0.2, seed: 3 });
  if (!r.ok) throw new Error(r.error.code);
  const used = [...r.data.train.rowNumbers, ...r.data.test.rowNumbers];
  return { data: r.data, rows: used.map((n) => Object.fromEntries(t.headers.map((h, i) => [h, t.rows[n - 1]![i] as string]))) };
}

const IRIS = { target: 'Loài', features: ['Dài đài hoa (cm)', 'Rộng đài hoa (cm)', 'Dài cánh hoa (cm)', 'Rộng cánh hoa (cm)'], task: 'classification' } as const;
const PENGUINS = { target: 'Loài', features: ['Dài cánh (mm)', 'Đảo', 'Cân nặng (g)'], task: 'classification' } as const;
const MASS = { target: 'Cân nặng (g)', features: ['Dài cánh (mm)', 'Loài'], task: 'regression' } as const;

export function tabularModel(kind: TabularModelKind, which: 'iris' | 'penguins' = 'penguins'): { file: TabularModelFile; inputs: TabularInput[] } {
  const isRegression = kind === 'linear' || kind === 'knn-regression';
  const { data, rows } = isRegression ? tabularData(penguinsCsv, MASS) : tabularData(which === 'iris' ? irisCsv : penguinsCsv, which === 'iris' ? IRIS : PENGUINS);
  return { file: exportTabularModel(data, trainTabular(data, { ...DEFAULT_MODEL_SETTINGS, kind }), META), inputs: rows };
}

export const ALL_TABULAR_KINDS: readonly TabularModelKind[] = ['tree', 'logistic', 'knn', 'linear', 'knn-regression'];

/** Mô hình âm thanh trên bộ tiếng tổng hợp có sẵn (chuông, còi, trống). */
export function audioModel(kind: VectorModelKind): { file: AudioModelFile; data: VectorData; trained: TrainedVectorModel; signals: Float32Array[] } {
  const sounds = soundDataset(1);
  const examples = sounds.map((s, i) => ({ id: `c${i}`, label: SOUND_KINDS.indexOf(s.kind), features: audioFeatures(fitClip(s.signal)) }));
  const r = prepareVectors(examples, ['Chuông', 'Còi', 'Trống'], { testRatio: 0.25, seed: 4 });
  if (!r.ok) throw new Error(r.error.code);
  const trained = trainVectorModel(r.data, { kind, c: 1, k: 3 });
  return { file: exportAudioModel(r.data, trained, META), data: r.data, trained, signals: sounds.map((s) => s.signal) };
}

/** Mô hình tư thế trên bộ tư thế tổng hợp có sẵn (cơ thể: 4 dáng tay, bàn tay: 3 cử chỉ). */
export function poseModel(pose: PoseKind, kind: VectorModelKind): { file: PoseModelFile; data: VectorData; trained: TrainedVectorModel; samples: Keypoint[][] } {
  const poses = poseDataset(pose, 2);
  const names = pose === 'body' ? ['Giơ tay', 'Dang tay', 'Chống hông', 'Thả tay'] : ['Xòe', 'Nắm', 'Chữ V'];
  const order: readonly string[] = pose === 'body' ? BODY_POSES : HAND_POSES;
  const examples = poses.map((p, i) => ({ id: `p${i}`, label: order.indexOf(p.pose), features: poseFeatures(pose, p.keypoints)! }));
  const r = prepareVectors(examples, names, { testRatio: 0.25, seed: 5 });
  if (!r.ok) throw new Error(r.error.code);
  const trained = trainVectorModel(r.data, { kind, c: 1, k: 3 });
  return { file: exportPoseModel(pose, r.data, trained, META), data: r.data, trained, samples: poses.map((p) => p.keypoints) };
}
