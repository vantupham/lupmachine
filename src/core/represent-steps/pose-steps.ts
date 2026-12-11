/**
 * Một tư thế đi qua các chặng biểu diễn, với đúng các con số mô hình nhận:
 * tọa độ pixel → dời gốc về tâm (giữa hông / cổ tay) → chia cho thước đo (chiều dài thân / bàn tay)
 * → khớp không thấy rõ thành 0 → duỗi thành [x0, y0, x1, y1, …].
 */
import type { Keypoint } from '@/core/pose/detectors';
import { keypointCount, keypointNames, MIN_KEYPOINT_SCORE, normalizationFrame, poseFeatures, type NormalizationFrame, type PoseKind } from '@/core/pose/features';
import type { VectorCell } from './vector-cell';

/** Khớp mặc định để theo dấu: cổ tay trái (cơ thể), đầu ngón trỏ (bàn tay). */
export const DEFAULT_JOINT: Record<PoseKind, number> = { body: 9, hand: 8 };

/** Hai đầu của thước đo: giữa hông → giữa vai (cơ thể), cổ tay → gốc ngón giữa (bàn tay). */
export interface PoseRuler {
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
}

export interface PoseJointStep {
  readonly index: number;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly score: number;
  readonly visible: boolean;
  /** Tọa độ đã chuẩn hóa mô hình nhận (0, 0 nếu khớp không thấy rõ). */
  readonly nx: number;
  readonly ny: number;
}

export interface PoseVectorSteps {
  readonly kind: PoseKind;
  readonly frame: NormalizationFrame;
  readonly ruler: PoseRuler;
  readonly joints: readonly PoseJointStep[];
  /** 2 ô cho mỗi khớp, theo thứ tự [x0, y0, x1, y1, …]; source là chỉ số khớp. */
  readonly cells: readonly VectorCell[];
}

const midpoint = (a: Keypoint, b: Keypoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function rulerOf(kind: PoseKind, k: readonly Keypoint[]): PoseRuler {
  if (kind === 'hand') return { from: { x: k[0]!.x, y: k[0]!.y }, to: { x: k[9]!.x, y: k[9]!.y } };
  return { from: midpoint(k[11]!, k[12]!), to: midpoint(k[5]!, k[6]!) };
}

/** null nếu số khớp sai hoặc không đủ khớp tin cậy để chuẩn hóa. */
export function poseVectorSteps(kind: PoseKind, keypoints: readonly Keypoint[]): PoseVectorSteps | null {
  if (keypoints.length !== keypointCount(kind)) return null;
  const frame = normalizationFrame(kind, keypoints);
  const features = poseFeatures(kind, keypoints);
  if (!frame || !features) return null;
  const names = keypointNames(kind);
  const joints = keypoints.map((k, index) => ({
    index,
    name: names[index] as string,
    x: k.x,
    y: k.y,
    score: k.score,
    visible: k.score >= MIN_KEYPOINT_SCORE,
    nx: features[2 * index] as number,
    ny: features[2 * index + 1] as number,
  }));
  const cells = joints.flatMap((j) => [
    { value: j.nx, label: `${j.name}.x`, source: j.index },
    { value: j.ny, label: `${j.name}.y`, source: j.index },
  ]);
  return { kind, frame, ruler: rulerOf(kind, keypoints), joints, cells };
}
