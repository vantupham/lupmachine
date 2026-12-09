import { useTranslation } from 'react-i18next';
import { auditImage } from '@/core/data-audit/image-audit';
import { VectorDataAudit } from '@/features/data-audit/VectorDataAudit';
import type { DataAuditState } from '@/features/data-audit/useDataAudit';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { useImageLabContext } from './lab/ImageLabContext';
import type { ImageAuditPrep } from './useImageAuditPrep';
import { useObjectUrl } from './useObjectUrl';

const IMAGE_CONTEXTS = ['image', 'sample'] as const;

interface ImageDataAuditProps {
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  /** Bộ nhớ số đo và tiến độ, dùng chung giữa khối làm nhanh và bước 1. */
  readonly prep: ImageAuditPrep;
  readonly classes: readonly ClassRecord[];
  /** Mọi ảnh của dự án, theo thứ tự thêm vào. */
  readonly samples: readonly SampleRecord[];
  readonly onDelete: (sampleId: string) => Promise<boolean>;
}

function Thumb({ sample, name }: { readonly sample: SampleRecord; readonly name: string }) {
  const { t } = useTranslation();
  const url = useObjectUrl(sample.image);
  return (
    <span className="flex items-center gap-2">
      <img src={url} alt={t('dataAudit.image.thumb', { name })} className="h-12 w-12 rounded object-cover" />
      <span className="truncate text-xs">{name}</span>
    </span>
  );
}

/**
 * "Phân tích lỗi" cho Studio ảnh. Bấm nút: trích vector MobileNet còn thiếu (dùng chung bộ nhớ đệm với bước 3),
 * đo điểm ảnh từng ảnh (nhớ theo id), rồi phân tích. Bằng chứng là ảnh nhỏ, sửa bằng xóa ảnh.
 */
export function ImageDataAudit({ idPrefix, audit, prep, classes, samples, onDelete }: ImageDataAuditProps) {
  const { t } = useTranslation();
  const lab = useImageLabContext();
  const nameOf = (classId: string) => classes.find((c) => c.id === classId)?.name ?? '';
  const usable = samples.filter((s) => classes.some((c) => c.id === s.classId));

  const compute =
    usable.length > 0
      ? async () => {
          const extracted = await lab.extractMissing();
          prep.setFeatureMissing(extracted === null);
          const features = extracted ?? lab.features;
          await prep.measureMissing(usable);
          // nhường một nhịp cho trình duyệt vẽ dòng tiến độ trước phép so từng cặp
          await new Promise((resolve) => setTimeout(resolve, 0));
          return auditImage({
            samples: usable.map((s) => ({
              id: s.id,
              label: nameOf(s.classId),
              source: s.source,
              split: s.split,
              measures: prep.measures.get(s.id) ?? null,
              vector: features.get(s.id) ?? null,
            })),
            classNames: classes.map((c) => c.name),
          });
        }
      : null;

  const status = lab.status;
  const progress = (
    <p role="status" className="text-sm text-muted">
      {status.phase === 'loading-model'
        ? t('dataAudit.image.loadingModel')
        : status.phase === 'extracting'
          ? t('dataAudit.image.extracting', { done: status.done, total: status.total })
          : t('dataAudit.image.measuring', { done: prep.progress?.done ?? 0, total: prep.progress?.total ?? usable.length })}
    </p>
  );

  const renderSample = (id: string) => {
    const sample = samples.find((s) => s.id === id);
    return sample ? <Thumb sample={sample} name={nameOf(sample.classId)} /> : null;
  };

  return (
    <VectorDataAudit
      idPrefix={idPrefix}
      audit={audit}
      compute={compute}
      contexts={IMAGE_CONTEXTS}
      renderSample={renderSample}
      onDelete={onDelete}
      progress={progress}
      // lỗi tải mô hình đã có thông báo riêng ở bước 3: phiếu chỉ nói nó đang thiếu gì, sau khi đã phân tích
      notice={audit.report && prep.isFeatureMissing ? <p className="text-sm text-danger">{t('dataAudit.image.featureError')}</p> : null}
    />
  );
}
