import { useTranslation } from 'react-i18next';
import { auditAudio } from '@/core/data-audit/audio-audit';
import type { VectorData } from '@/core/ml/vector-classifier';
import { VectorDataAudit } from '@/features/data-audit/VectorDataAudit';
import type { DataAuditState } from '@/features/data-audit/useDataAudit';
import type { AudioClipRecord, ClassRecord } from '@/storage/db';
import { clipSamples } from '@/storage/repositories/audio-repository';
import { playClip } from './audio-io.browser';
import { Waveform } from './viz';

const AUDIO_CONTEXTS = ['audio', 'sample'] as const;

interface AudioDataAuditProps {
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  readonly classes: readonly ClassRecord[];
  /** Mọi đoạn thuộc một nhóm còn tồn tại, theo thứ tự thêm vào. */
  readonly clips: readonly AudioClipRecord[];
  readonly data: VectorData | null;
  readonly onDelete: (clipId: string) => Promise<boolean>;
}

/** "Phân tích lỗi" cho Studio âm thanh: bằng chứng là đoạn âm thanh (bấm để nghe), sửa bằng xóa đoạn. */
export function AudioDataAudit({ idPrefix, audit, classes, clips, data, onDelete }: AudioDataAuditProps) {
  const { t } = useTranslation();
  const nameOf = (classId: string) => classes.find((c) => c.id === classId)?.name ?? '';
  const compute =
    clips.length > 0
      ? () =>
          auditAudio({
            clips: clips.map((c) => ({ id: c.id, label: nameOf(c.classId), source: c.source, samples: clipSamples(c) })),
            classNames: classes.map((c) => c.name),
            data,
          })
      : null;

  const renderSample = (id: string) => {
    const clip = clips.find((c) => c.id === id);
    if (!clip) return null;
    const samples = clipSamples(clip);
    return (
      <button type="button" className="flex w-40 items-center gap-2" onClick={() => playClip(samples)} aria-label={t('dataAudit.sample.play', { name: nameOf(clip.classId) })}>
        <span className="w-20 shrink-0"><Waveform samples={samples} label="" height={28} /></span>
        <span className="truncate text-xs">{nameOf(clip.classId)}</span>
      </button>
    );
  };

  return <VectorDataAudit idPrefix={idPrefix} audit={audit} compute={compute} contexts={AUDIO_CONTEXTS} renderSample={renderSample} onDelete={onDelete} />;
}
