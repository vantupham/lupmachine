import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { KnnResult } from '@/core/algorithms/knn';
import type { DistanceSteps } from '@/core/train-steps/knn-sample';
import { storeCounts } from '@/core/train-steps/knn-sample';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { ClassMarker } from '@/ui/ClassMarker';
import type { KnnGrowthProps } from './KnnGrowth';
import { shortName, SHOWN_TERMS } from './SampleFollow';

/** Số mẫu trong kho hiện ra làm ví dụ. */
const STORE_PREVIEW = 4;

export interface KnnView extends KnnGrowthProps {
  readonly query: readonly number[];
  readonly queryLabel: string;
  readonly actual: number;
  readonly result: KnnResult;
  readonly distance: DistanceSteps;
  readonly nearestX: readonly number[];
  readonly fmt: (value: number, digits?: number) => string;
  /** Lớp (phân loại) hoặc giá trị (hồi quy) của một mẫu, để đọc. */
  readonly outcome: (y: number) => string;
}

/** Chặng 1: huấn luyện chỉ là cất mọi mẫu vào kho. */
export function StoreStage({ view }: { readonly view: KnnView }) {
  const { t } = useTranslation();
  const { trainXs, trainYs, classNames, featureNames, trainLabel, outcome } = view;
  const dim = trainXs[0]?.length ?? 0;
  const shown = Math.min(dim, SHOWN_TERMS);
  const counts = classNames ? storeCounts(trainYs, classNames.length) : null;
  const more = trainXs.length - STORE_PREVIEW;
  return (
    <div className="space-y-3" data-testid="knn-store">
      <p>{t('growth.knn.store.body', { n: trainXs.length })}</p>
      {counts && classNames && (
        <ul className="flex flex-wrap gap-2 text-xs" aria-label={t('growth.knn.store.countsLabel')}>
          {counts.map((count, cls) => (
            <li key={cls} className="rounded border border-rule px-2 py-0.5">
              <ClassMarker index={cls} className="mr-1" />
              {t('growth.knn.store.count', { cls: classNames[cls] ?? '', n: count })}
            </li>
          ))}
        </ul>
      )}
      {dim > shown && <p className="text-xs text-muted">{t('growth.knn.store.firstCells', { shown, n: dim })}</p>}
      <ul className="space-y-2">
        {trainXs.slice(0, STORE_PREVIEW).map((x, i) => (
          <li key={i} className="space-y-1">
            <p className="text-xs font-semibold">{t('growth.knn.sampleOutcome', { label: trainLabel(i), outcome: outcome(trainYs[i] ?? 0) })}</p>
            <VectorCells
              fly
              digits={2}
              label={trainLabel(i)}
              cells={x.slice(0, shown).map((value) => ({ value }))}
              caption={(n) => shortName(featureNames[n - 1] ?? '')}
            />
          </li>
        ))}
      </ul>
      {more > 0 && <p className="text-xs text-muted">{t('growth.knn.store.more', { n: more })}</p>}
    </div>
  );
}

/** Chặng 2: khoảng cách tới mẫu gần nhất, tính từng ô (a − b)², cộng lại rồi lấy căn. */
export function DistanceStage({ view }: { readonly view: KnnView }) {
  const { t } = useTranslation();
  const { trainXs, trainYs, featureNames, trainLabel, queryLabel, result, distance, fmt, outcome } = view;
  const nearest = result.neighbors[0];
  if (!nearest) return null;
  const terms = distance.terms;
  const caption = (n: number) => shortName(featureNames[terms[n - 1]?.index ?? 0] ?? '');
  const dim = view.query.length;
  return (
    <div className="space-y-3" data-testid="knn-distance">
      <p>{t('growth.knn.distance.body', { n: trainXs.length })}</p>
      <p className="text-xs font-semibold">
        {t('growth.knn.distance.nearest', { label: trainLabel(nearest.index), outcome: outcome(trainYs[nearest.index] ?? 0) })}
      </p>
      {dim > terms.length && <p className="text-xs text-muted">{t('growth.knn.distance.topCells', { shown: terms.length, n: dim })}</p>}
      <Row title={t('growth.knn.distance.aRow', { label: queryLabel })}>
        <VectorCells digits={2} label={t('growth.knn.distance.aRow', { label: queryLabel })} cells={terms.map((term) => ({ value: term.a, label: 'a' }))} caption={caption} />
      </Row>
      <Row title={t('growth.knn.distance.bRow', { label: trainLabel(nearest.index) })}>
        <VectorCells digits={2} label={t('growth.knn.distance.bRow', { label: trainLabel(nearest.index) })} cells={terms.map((term) => ({ value: term.b, label: 'b' }))} caption={caption} />
      </Row>
      <Row title={t('growth.knn.distance.squaredRow')}>
        <VectorCells
          fly
          digits={3}
          scale="range"
          label={t('growth.knn.distance.squaredRow')}
          cells={terms.map((term) => ({ value: term.squared, label: t('growth.knn.distance.squaredTag') }))}
          caption={caption}
        />
      </Row>
      <p className="font-mono" data-testid="knn-sum">
        {distance.rest > 0
          ? t('growth.knn.distance.sumWithRest', { rest: fmt(distance.rest), sum: fmt(distance.sum) })
          : t('growth.knn.distance.sum', { sum: fmt(distance.sum) })}
      </p>
      <p className="font-mono" data-testid="knn-root">{t('growth.knn.distance.root', { sum: fmt(distance.sum), distance: fmt(distance.distance) })}</p>
      <p className="text-xs text-muted">{t('growth.knn.distance.note')}</p>
    </div>
  );
}

function Row({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted" aria-hidden="true">{title}</p>
      {children}
    </div>
  );
}

/** Chặng 3: k mẫu gần nhất bỏ phiếu (phân loại) hoặc lấy trung bình (hồi quy). */
export function VoteStage({ view }: { readonly view: KnnView }) {
  const { t } = useTranslation();
  const { trainYs, classNames, trainLabel, result, actual, fmt, outcome } = view;
  const neighbors = result.neighbors;
  const mean = neighbors.reduce((s, n) => s + (trainYs[n.index] ?? 0), 0) / Math.max(1, neighbors.length);
  return (
    <div className="space-y-3" data-testid="knn-vote">
      <p>{t('growth.knn.vote.body', { k: neighbors.length })}</p>
      <ol className="space-y-1 text-xs">
        {neighbors.map((n, rank) => (
          <li key={n.index} className="flex flex-wrap items-center gap-2" data-testid="knn-neighbor">
            <span className="font-mono">{rank + 1}.</span>
            {classNames && <ClassMarker index={trainYs[n.index] ?? 0} />}
            <span>{t('growth.knn.sampleOutcome', { label: trainLabel(n.index), outcome: outcome(trainYs[n.index] ?? 0) })}</span>
            <span className="font-mono text-muted">{t('growth.knn.vote.distance', { value: fmt(n.distance) })}</span>
          </li>
        ))}
      </ol>
      {classNames ? (
        <>
          <ul className="flex flex-wrap gap-2 text-xs" aria-label={t('growth.knn.vote.votesLabel')}>
            {result.votes.map((votes, cls) => (
              <li key={cls} className={`rounded border px-2 py-0.5 ${cls === result.label ? 'border-primary font-semibold' : 'border-rule'}`}>
                <ClassMarker index={cls} className="mr-1" />
                {t('growth.knn.vote.votes', { cls: classNames[cls] ?? '', n: votes })}
              </li>
            ))}
          </ul>
          <p className="font-mono" data-testid="knn-prediction">
            {t('growth.knn.vote.result', { predicted: classNames[result.label] ?? '', actual: classNames[actual] ?? '' })}
          </p>
          <p className="text-xs text-muted">{t('growth.knn.vote.note')}</p>
        </>
      ) : (
        <p className="font-mono" data-testid="knn-prediction">
          {t('growth.knn.vote.average', { k: neighbors.length, value: fmt(mean), actual: fmt(actual) })}
        </p>
      )}
    </div>
  );
}
