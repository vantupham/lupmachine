import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LinearModel } from '@/core/algorithms/linear-regression';
import { linearSampleSteps } from '@/core/train-steps/linear-sample';
import { formatReadable } from '@/features/studio/vector/format';
import { ModePanel } from '@/features/studio/vector/ModePanel';
import { SHOWN_TERMS, TermCells } from './SampleFollow';

interface LinearGrowthProps {
  readonly model: LinearModel;
  /** Đúng dữ liệu mà mô hình học (giá trị gốc) và giá trị cần dự đoán. */
  readonly xs: readonly (readonly number[])[];
  readonly ys: readonly number[];
  readonly featureNames: readonly string[];
  readonly target: string;
  readonly sampleLabel: (index: number) => string;
}

/** Bước 4 (hồi quy tuyến tính): không có vòng lặp, máy giải một lần; theo một dòng để thấy ŷ = Σ w·x + b. */
export function LinearGrowth(props: LinearGrowthProps) {
  const { t } = useTranslation();
  return (
    <ModePanel title={t('growth.linear.title')} testId="linear-growth">
      <LinearSample {...props} />
    </ModePanel>
  );
}

function LinearSample({ model, xs, ys, featureNames, target, sampleLabel }: LinearGrowthProps) {
  const { t, i18n } = useTranslation();
  const [index, setIndex] = useState(0);
  const at = Math.min(index, xs.length - 1);
  const x = xs[at];
  if (!x) return null;
  const steps = linearSampleSteps(model, x, ys[at] ?? 0, SHOWN_TERMS);
  const fmt = (v: number) => formatReadable(v, i18n.language, 3);
  return (
    <div className="space-y-3 text-sm" data-testid="linear-sample">
      <p className="text-muted">{t('growth.linear.lead')}</p>
      <label className="flex max-w-md flex-col text-xs text-muted">
        {t('growth.sample.pick')}
        <select value={at} onChange={(e) => setIndex(Number(e.target.value))} className="mt-1 rounded border border-rule bg-surface px-2 py-1 text-sm text-ink">
          {xs.map((_, i) => (
            <option key={i} value={i}>{sampleLabel(i)}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted">
        {steps.terms.length === x.length ? t('growth.sample.allTerms', { n: x.length }) : t('growth.sample.topTerms', { shown: steps.terms.length, n: x.length })}
      </p>
      <TermCells key={at} terms={steps.terms} featureNames={featureNames} label={t('growth.linear.termsLabel', { target })} />
      <p className="font-mono" data-testid="linear-prediction">{t('growth.linear.prediction', { b: fmt(steps.intercept), target, value: fmt(steps.prediction) })}</p>
      <p className="font-mono" data-testid="linear-error">{t('growth.linear.error', { actual: fmt(steps.actual), error: fmt(steps.error), squared: fmt(steps.error * steps.error) })}</p>
      <p className="text-xs text-muted">{t('growth.linear.note')}</p>
    </div>
  );
}
