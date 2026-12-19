import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { DEFAULT_TRAIN_OPTIONS } from '../lab/train-defaults';
import type { ImageLab } from '../lab/useImageLab';
import { ArrowDown } from '@/ui/icons';
import { revealHeading } from '@/features/studio/quick/reveal-heading';
import { youngScore } from '@/features/studio/quick/score-text';
import { useModeStore } from '@/ui/mode-store';
import { TrainStages } from './TrainStages';
import { flowPhaseOf, useReportFlowPhase } from '@/features/studio/quick/flow-phase';

/** Cần ít nhất chừng này lớp có ảnh Huấn luyện mới huấn luyện được (khớp với lab-data). */
const MIN_CLASSES_WITH_IMAGES = 2;

interface QuickTrainProps {
  readonly classes: readonly ClassRecord[];
  readonly samples: readonly SampleRecord[];
  readonly lab: ImageLab;
}

/** Cột 2: một nút làm hết (biến ảnh thành vector → huấn luyện 50 lượt), kèm đường "mở nắp" xuống bước 4. */
export function QuickTrain({ classes, samples, lab }: QuickTrainProps) {
  const { t } = useTranslation();
  const ids = new Set(classes.map((c) => c.id));
  const classesWithImages = new Set(samples.filter((s) => s.split === 'train' && ids.has(s.classId)).map((s) => s.classId)).size;
  const isReady = classesWithImages >= MIN_CLASSES_WITH_IMAGES;
  const isExtracting = lab.status.phase === 'loading-model' || lab.status.phase === 'extracting';
  const isBusy = isExtracting || lab.isTraining || lab.isQuickPreparing;
  /** Đã bấm "Huấn luyện nhanh" ít nhất một lần: từ đó mới hiện các chặng. */
  const [hasStarted, setHasStarted] = useState(false);
  const showStages = hasStarted && (isBusy || !lab.isStale);
  useReportFlowPhase(flowPhaseOf({ isBlocked: !isReady, isBusy, hasFreshModel: lab.snapshot !== null && !lab.isStale }));

  return (
    <div className="space-y-3">
      <button
        type="button"
        data-flow-hub=""
        className="btn btn-primary w-full justify-center py-3 text-base"
        disabled={!isReady || isBusy}
        onClick={() => {
          setHasStarted(true);
          void lab.trainQuick();
        }}
      >
        {t('project.quick.train')}
      </button>
      {!isReady && <p className="text-sm text-warning">{t('project.quick.needClasses')}</p>}
      {showStages && <TrainStages lab={lab} />}
      <div className="min-h-10 text-sm">
        <p aria-live="polite">
          <TrainProgress lab={lab} />
        </p>
        {lab.isTraining && !showStages && (
          <p aria-hidden="true" className="font-mono text-xs text-muted">
            {t('project.quick.epochCounter', { epoch: lab.snapshots.length, total: lab.lastOptions?.epochs ?? DEFAULT_TRAIN_OPTIONS.epochs })}
          </p>
        )}
      </div>
      <p className="text-xs text-muted">{t('project.quick.defaults', { epochs: DEFAULT_TRAIN_OPTIONS.epochs })}</p>
      <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => revealHeading('train-title')}>
        {t('project.quick.openLid')} <ArrowDown />
      </button>
    </div>
  );
}

function TrainProgress({ lab }: { readonly lab: ImageLab }) {
  const { t } = useTranslation();
  const isYoung = useModeStore((s) => s.isYoung);
  const { status, isTraining, isStale, snapshot, notice } = lab;
  if (status.phase === 'loading-model') return <>{t('project.quick.loadingModel')}</>;
  if (status.phase === 'extracting') return <>{t('project.quick.extracting', { done: status.done, total: status.total })}</>;
  if (status.phase === 'error') return <span className="text-danger">{t('project.quick.error', { message: status.message })}</span>;
  if (notice?.kind === 'error') return <span className="text-danger">{notice.text}</span>;
  if (isStale) return <span className="text-warning">{t('project.quick.stale')}</span>;
  if (isTraining) return <>{t('project.quick.training')}</>;
  if (snapshot) {
    const text = isYoung ? youngScore(t, snapshot.train.accuracy).result : t('project.quick.done', { percent: Math.round(snapshot.train.accuracy * 100) });
    return <span className="font-medium text-accent">{text}</span>;
  }
  return null;
}
