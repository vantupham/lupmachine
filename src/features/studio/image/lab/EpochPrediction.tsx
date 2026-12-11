import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { EpochSnapshot, SoftmaxParams } from '@/core/ml/softmax-regression';
import { guessesByEpoch, settledEpoch, type EpochGuess } from '@/core/train-steps/epoch-prediction';
import type { SampleRecord } from '@/storage/db';
import { useObjectUrl } from '../useObjectUrl';
import { LineChart } from './LineChart';
import { ClassBars, POSITIVE } from './step-visuals';

interface EpochPredictionProps {
  readonly sample: SampleRecord;
  readonly vector: Float32Array;
  /** Lớp đúng của ảnh (chỉ số trong danh sách lớp). */
  readonly label: number;
  readonly classNames: readonly string[];
  readonly snapshots: readonly EpochSnapshot[];
  /** Epoch đang xem trên thanh phát lại (null: epoch cuối). */
  readonly epoch: number | null;
}

/**
 * Trọng số của mỗi epoch không đổi sau khi lưu, nên nhớ kết quả theo (trọng số, vector): khi đang huấn luyện,
 * mảng snapshots mới mỗi epoch mà chỉ phải tính thêm epoch vừa xong.
 */
const GUESS_CACHE = new WeakMap<SoftmaxParams, WeakMap<Float32Array, EpochGuess>>();

function cachedGuesses(snapshots: readonly EpochSnapshot[], vector: Float32Array): EpochGuess[] {
  return snapshots.flatMap((s) => {
    const byVector = GUESS_CACHE.get(s.params) ?? new WeakMap<Float32Array, EpochGuess>();
    GUESS_CACHE.set(s.params, byVector);
    const hit = byVector.get(vector);
    if (hit) return [hit];
    const [guess] = guessesByEpoch([s], vector);
    if (guess) byVector.set(vector, guess);
    return guess ? [guess] : [];
  });
}

/** Bước 4 (dự án ảnh): ảnh đang chọn được tầng Dense đoán ra sao ở từng epoch, chạy theo thanh phát lại. */
export function EpochPrediction({ sample, vector, label, classNames, snapshots, epoch }: EpochPredictionProps) {
  const { t, i18n } = useTranslation();
  const url = useObjectUrl(sample.image);
  const guesses = useMemo(() => cachedGuesses(snapshots, vector), [snapshots, vector]);
  const last = guesses.at(-1);
  if (!last) return null;
  const shown = guesses.find((g) => g.epoch === (epoch ?? last.epoch)) ?? last;
  const settled = settledEpoch(guesses, label);
  const pct = (v: number) => (v * 100).toLocaleString(i18n.language, { maximumFractionDigits: 1 });
  const isRight = shown.predicted === label;
  const trueName = classNames[label] ?? '';

  return (
    <section className="space-y-3 rounded border border-rule p-3" aria-labelledby="epoch-prediction-title" data-testid="epoch-prediction">
      <h3 id="epoch-prediction-title" className="font-semibold">{t('trainSteps.epoch.title')}</h3>
      <div className="grid gap-4 md:grid-cols-[auto_1fr_20rem]">
        <img src={url} alt="" width={96} height={96} className="h-24 w-24 rounded-sm border border-rule object-cover" />
        <div className="space-y-2 text-sm">
          <p data-testid="epoch-prediction-status" aria-live="polite" className={isRight ? 'text-accent' : 'text-warning'}>
            {t(isRight ? 'trainSteps.epoch.right' : 'trainSteps.epoch.wrong', {
              epoch: shown.epoch,
              guess: classNames[shown.predicted] ?? '',
              p: pct(shown.proba[shown.predicted]!),
              cls: trueName,
              pTrue: pct(shown.proba[label] ?? 0),
            })}
          </p>
          <ClassBars classNames={classNames} values={shown.proba} signed={false} highlight={label} testId="epoch-prediction-bars" />
          <p className="text-xs text-muted" data-testid="epoch-prediction-settled">
            {settled === null ? t('trainSteps.epoch.neverSettled', { cls: trueName }) : t('trainSteps.epoch.settled', { epoch: settled, cls: trueName })}
          </p>
        </div>
        <LineChart
          title={t('trainSteps.epoch.chart', { cls: trueName })}
          series={[{ label: trueName, color: POSITIVE, values: guesses.map((g) => (g.proba[label] ?? 0) * 100) }]}
          maxX={last.epoch}
          yMax={100}
          markerX={shown.epoch}
        />
      </div>
      <p className="text-xs text-muted">{t('trainSteps.epoch.note')}</p>
    </section>
  );
}
