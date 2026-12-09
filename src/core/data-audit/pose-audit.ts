/** "Phân tích lỗi" cho dự án tư thế: đo trên tọa độ khớp gốc, rồi phần chung trên vector khớp đã chuẩn hóa. */
import type { VectorData } from '@/core/ml/vector-classifier';
import type { Keypoint } from '@/core/pose/detectors';
import { MIN_KEYPOINT_SCORE, normalizationFrame, type PoseKind } from '@/core/pose/features';
import { MISSING_RATIO } from '@/core/pose/pose-quality';
import { finding } from './class-checks';
import type { AuditFinding, AuditReport } from './types';
import { auditVectors, MAX_EVIDENCE, type VectorAuditSample } from './vector-audit';

/** Tỉ lệ mẫu không dùng được từ mức này trở lên là lỗi nặng. */
export const UNUSABLE_ERROR_RATIO = 0.3;

export interface PoseAuditSample extends VectorAuditSample {
  readonly keypoints: readonly Keypoint[];
}

export interface PoseAuditInput {
  readonly kind: PoseKind;
  readonly poses: readonly PoseAuditSample[];
  readonly classNames: readonly string[];
  readonly data: VectorData | null;
}

/** Số khớp không thấy rõ: mô hình nhận số 0 ở các khớp này. */
export function hiddenJoints(keypoints: readonly Keypoint[]): number {
  return keypoints.filter((k) => k.score < MIN_KEYPOINT_SCORE).length;
}

function poseFindings(kind: PoseKind, poses: readonly PoseAuditSample[]): AuditFinding[] {
  const evidence = (list: readonly PoseAuditSample[]) => list.slice(0, MAX_EVIDENCE).map((p) => ({ kind: 'sample' as const, id: p.id }));
  const unusable = poses.filter((p) => normalizationFrame(kind, p.keypoints) === null);
  const missing = poses.filter((p) => !unusable.includes(p) && hiddenJoints(p.keypoints) > p.keypoints.length * MISSING_RATIO);
  return [
    ...(unusable.length > 0
      ? [finding('missing', 'unusable-poses', { count: unusable.length }, evidence(unusable), unusable.length / poses.length >= UNUSABLE_ERROR_RATIO ? 'error' : 'warn')]
      : []),
    ...(missing.length > 0 ? [finding('noise', 'missing-joints', { count: missing.length, percent: Math.round(MISSING_RATIO * 100) }, evidence(missing))] : []),
  ];
}

export function auditPose({ kind, poses, classNames, data }: PoseAuditInput): AuditReport {
  const hidden = new Map(poses.map((p) => [p.id, hiddenJoints(p.keypoints)]));
  return auditVectors({
    samples: poses,
    classNames,
    data,
    recordFindings: poseFindings(kind, poses),
    cues: [{ code: 'hidden-joints', valueOf: (id) => hidden.get(id) ?? null }],
  });
}
