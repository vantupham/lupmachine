import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LogisticIterate } from '@/core/algorithms/logistic-regression';
import { logisticSampleSteps, trueProbaByIteration, type SampleTerm } from '@/core/train-steps/linear-sample';
import { LineChart } from '@/features/studio/image/lab/LineChart';
import { ClassBars, POSITIVE } from '@/features/studio/image/lab/step-visuals';
import { formatReadable } from '@/features/studio/vector/format';
import { VectorCells } from '@/features/studio/vector/VectorCells';

/** Ít đặc trưng (bảng số, tư thế) thì hiện mọi tích; nhiều (văn bản, âm thanh) thì hiện ngần này tích lớn nhất. */
export const SHOWN_TERMS = 12;
const MAX_CAPTION = 12;

export function shortName(name: string): string {
  return name.length > MAX_CAPTION ? `${name.slice(0, MAX_CAPTION - 1)}…` : name;
}

/** Hàng ô các tích w·x của một mẫu: nhãn trên mỗi ô là tên đặc trưng. */
export function TermCells({ terms, featureNames, label }: { readonly terms: readonly SampleTerm[]; readonly featureNames: readonly string[]; readonly label: string }) {
  const { t } = useTranslation();
  return (
    <VectorCells
      fly
      digits={3}
      label={label}
      cells={terms.map((term) => ({ value: term.product, label: t('growth.sample.termTag') }))}
      caption={(n) => shortName(featureNames[terms[n - 1]?.index ?? 0] ?? '')}
    />
  );
}

interface SampleFollowProps {
  readonly history: readonly LogisticIterate[];
  /** Vòng lặp đang xem (theo thanh kéo phía trên). */
  readonly iteration: number;
  readonly xs: readonly (readonly number[])[];
  readonly ys: readonly number[];
  readonly classNames: readonly string[];
  readonly featureNames: readonly string[];
  /** Tên ngắn của mẫu thứ i (hàng của bảng, câu, đoạn âm…). */
  readonly sampleLabel: (index: number) => string;
}

/** Theo một mẫu Huấn luyện qua các vòng lặp: điểm của nó cộng từ các tích, xác suất lớp đúng tăng dần. */
export function SampleFollow({ history, iteration, xs, ys, classNames, featureNames, sampleLabel }: SampleFollowProps) {
  const { t, i18n } = useTranslation();
  // chọn lại mẫu đầu khi dữ liệu đổi (huấn luyện lại với dữ liệu khác)
  const [pick, setPick] = useState({ xs, index: 0 });
  const at = Math.min(pick.xs === xs ? pick.index : 0, xs.length - 1);
  const x = xs[at];
  const cls = ys[at] ?? 0;
  const model = history[iteration]?.model;
  const curve = useMemo(() => (x ? trueProbaByIteration(history, x, cls) : []), [history, x, cls]);
  if (!x || !model) return null;
  const steps = logisticSampleSteps(model, x, cls, SHOWN_TERMS);
  const fmt = (v: number, d = 3) => formatReadable(v, i18n.language, d);
  const name = classNames[cls] ?? '';
  const isAll = x.length <= SHOWN_TERMS;
  const last = history.length - 1;

  return (
    <section className="space-y-3 rounded border border-rule p-3" aria-labelledby="sample-follow-title" data-testid="sample-follow">
      <h4 id="sample-follow-title" className="font-semibold">{t('growth.sample.title')}</h4>
      <SamplePicker value={at} count={xs.length} labelOf={(i) => t('growth.sample.option', { label: sampleLabel(i), cls: classNames[ys[i] ?? 0] ?? '' })} onChange={(index) => setPick({ xs, index })} deps={[ys, classNames, sampleLabel]} />
      <p className="text-sm">{t('growth.sample.body', { cls: name })}</p>
      <p className="text-xs text-muted">{isAll ? t('growth.sample.allTerms', { n: x.length }) : t('growth.sample.topTerms', { shown: steps.terms.length, n: x.length.toLocaleString(i18n.language) })}</p>
      <TermCells key={`${at}:${iteration}`} terms={steps.terms} featureNames={featureNames} label={t('growth.sample.termsLabel', { cls: name })} />
      <p className="font-mono text-sm" data-testid="sample-follow-score">
        {t('growth.sample.score', { iteration, b: fmt(steps.base), cls: name, score: fmt(steps.score) })}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <p className="text-sm font-medium">{t('growth.sample.probaTitle')}</p>
          <ClassBars classNames={classNames} values={steps.proba} signed={false} highlight={cls} testId="sample-follow-proba" />
        </div>
        <LineChart
          title={t('growth.sample.curve', { cls: name })}
          series={[{ label: name, color: POSITIVE, values: curve.map((p) => p * 100) }]}
          maxX={last}
          yMax={100}
          markerX={iteration}
          xAxisLabel={t('growth.logistic.axis', { n: last })}
        />
      </div>
      <p className="text-xs text-muted">{t('growth.sample.note')}</p>
    </section>
  );
}

interface SamplePickerProps {
  readonly value: number;
  readonly count: number;
  readonly labelOf: (index: number) => string;
  readonly onChange: (index: number) => void;
  /** Những gì tên mẫu phụ thuộc vào: đổi thì mới dựng lại danh sách (không dựng lại mỗi lần kéo thanh vòng lặp). */
  readonly deps: readonly unknown[];
  /** Nhãn của ô chọn; mặc định là mẫu Huấn luyện. */
  readonly label?: string;
}

/** Ô chọn mẫu: danh sách có thể dài (cả nghìn dòng), nên chỉ dựng lại khi dữ liệu hay vị trí chọn đổi. */
export const SamplePicker = memo(
  function SamplePicker({ value, count, labelOf, onChange, label }: SamplePickerProps) {
    const { t } = useTranslation();
    return (
      <label className="flex max-w-md flex-col text-xs text-muted">
        {label ?? t('growth.sample.pick')}
        <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 rounded border border-rule bg-surface px-2 py-1 text-sm text-ink">
          {Array.from({ length: count }, (_, i) => (
            <option key={i} value={i}>{labelOf(i)}</option>
          ))}
        </select>
      </label>
    );
  },
  (a, b) => a.value === b.value && a.count === b.count && a.label === b.label && a.deps.length === b.deps.length && a.deps.every((d, i) => d === b.deps[i]),
);
