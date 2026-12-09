import { useTranslation } from 'react-i18next';
import { auditPose } from '@/core/data-audit/pose-audit';
import type { VectorData } from '@/core/ml/vector-classifier';
import { unpackKeypoints, type PoseKind } from '@/core/pose/features';
import { VectorDataAudit } from '@/features/data-audit/VectorDataAudit';
import type { DataAuditState } from '@/features/data-audit/useDataAudit';
import type { ClassRecord, PoseSampleRecord } from '@/storage/db';
import { Skeleton } from './Skeleton';

const POSE_CONTEXTS = ['pose', 'sample'] as const;

interface PoseDataAuditProps {
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  readonly kind: PoseKind;
  readonly classes: readonly ClassRecord[];
  /** Mọi tư thế (đúng loại) thuộc một nhóm còn tồn tại, theo thứ tự thêm vào. */
  readonly poses: readonly PoseSampleRecord[];
  readonly data: VectorData | null;
  readonly onDelete: (poseId: string) => Promise<boolean>;
}

/** "Phân tích lỗi" cho Studio tư thế: bằng chứng là hình khung xương, sửa bằng xóa tư thế. */
export function PoseDataAudit({ idPrefix, audit, kind, classes, poses, data, onDelete }: PoseDataAuditProps) {
  const { t } = useTranslation();
  const nameOf = (classId: string) => classes.find((c) => c.id === classId)?.name ?? '';
  const compute =
    poses.length > 0
      ? () =>
          auditPose({
            kind,
            poses: poses.map((p) => ({ id: p.id, label: nameOf(p.classId), source: p.source, keypoints: unpackKeypoints(p.keypoints) })),
            classNames: classes.map((c) => c.name),
            data,
          })
      : null;

  const renderSample = (id: string) => {
    const pose = poses.find((p) => p.id === id);
    if (!pose) return null;
    return (
      <span className="flex items-center gap-2">
        <span className="w-14 shrink-0">
          <Skeleton kind={pose.kind} keypoints={unpackKeypoints(pose.keypoints)} width={pose.width} height={pose.height} label={t('pose.data.thumb', { name: nameOf(pose.classId) })} />
        </span>
        <span className="truncate text-xs">{nameOf(pose.classId)}</span>
      </span>
    );
  };

  return <VectorDataAudit idPrefix={idPrefix} audit={audit} compute={compute} contexts={POSE_CONTEXTS} renderSample={renderSample} onDelete={onDelete} />;
}
