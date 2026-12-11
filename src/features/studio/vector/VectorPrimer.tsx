import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RangeField } from '@/features/playground/controls';
import { VectorCells } from './VectorCells';

/** Phiếu của An (cố định) và thang vẽ của hình so sánh hai bạn. */
const AN = { height: 150, weight: 40, shoe: 37 } as const;
const HEIGHT_RANGE = [130, 180] as const;
const WEIGHT_RANGE = [30, 60] as const;
const PLOT_W = 260;
const PLOT_H = 180;
const PAD = 28;

const px = (v: number, [lo, hi]: readonly [number, number], size: number) => PAD + ((v - lo) / (hi - lo)) * (size - 2 * PAD);

/** "Vector là gì?": phiếu 3 ô của một bạn, ba quy tắc, và hai bạn thành hai điểm (gần hay xa). */
export function VectorPrimer() {
  const { t, i18n } = useTranslation();
  const [height, setHeight] = useState(155);
  const [weight, setWeight] = useState(45);
  const fmt = (v: number) => v.toLocaleString(i18n.language, { maximumFractionDigits: 1 });
  const distance = Math.hypot(height - AN.height, weight - AN.weight);
  const point = (h: number, w: number) => ({ x: px(h, HEIGHT_RANGE, PLOT_W), y: PLOT_H - px(w, WEIGHT_RANGE, PLOT_H) });
  const an = point(AN.height, AN.weight);
  const binh = point(height, weight);

  return (
    <details className="rounded border border-rule p-3" data-testid="vector-primer">
      <summary className="cursor-pointer font-semibold">{t('vectorSteps.primer.summary')}</summary>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm">{t('vectorSteps.primer.lead')}</p>
          <VectorCells
            label={t('vectorSteps.primer.cardTitle')}
            cells={[
              { value: AN.height, label: t('vectorSteps.primer.height') },
              { value: AN.weight, label: t('vectorSteps.primer.weight') },
              { value: AN.shoe, label: t('vectorSteps.primer.shoe') },
            ]}
          />
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>{t('vectorSteps.primer.rule1')}</li>
            <li>{t('vectorSteps.primer.rule2')}</li>
            <li>{t('vectorSteps.primer.rule3')}</li>
          </ul>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t('vectorSteps.primer.compareTitle')}</p>
          <RangeField label={t('vectorSteps.primer.binhHeight')} value={height} min={HEIGHT_RANGE[0]} max={HEIGHT_RANGE[1]} onChange={setHeight} />
          <RangeField label={t('vectorSteps.primer.binhWeight')} value={weight} min={WEIGHT_RANGE[0]} max={WEIGHT_RANGE[1]} onChange={setWeight} />
          <svg viewBox={`0 0 ${PLOT_W} ${PLOT_H}`} className="h-auto w-full max-w-xs" role="img" aria-label={t('vectorSteps.primer.plotLabel')}>
            <line x1={PAD} y1={PLOT_H - PAD} x2={PLOT_W - PAD / 2} y2={PLOT_H - PAD} className="stroke-rule" />
            <line x1={PAD} y1={PAD / 2} x2={PAD} y2={PLOT_H - PAD} className="stroke-rule" />
            <text x={PLOT_W - PAD / 2} y={PLOT_H - 8} textAnchor="end" className="fill-muted text-[10px]">{t('vectorSteps.primer.height')}</text>
            <text x={4} y={PAD / 2} className="fill-muted text-[10px]">{t('vectorSteps.primer.weight')}</text>
            <line x1={an.x} y1={an.y} x2={binh.x} y2={binh.y} stroke="currentColor" strokeDasharray="3 3" className="text-muted" />
            <circle cx={an.x} cy={an.y} r={6} fill="var(--color-primary)" />
            <text x={an.x + 8} y={an.y - 6} className="fill-ink text-[11px]">An</text>
            <circle cx={binh.x} cy={binh.y} r={6} fill="var(--color-warning)" />
            <text x={binh.x + 8} y={binh.y - 6} className="fill-ink text-[11px]">Bình</text>
          </svg>
          <p className="font-mono text-sm" data-testid="primer-distance">{t('vectorSteps.primer.distance', { d: fmt(distance) })}</p>
          <p className="text-xs text-muted">{t('vectorSteps.primer.distanceNote')}</p>
        </div>
      </div>
    </details>
  );
}
