import { useTranslation } from 'react-i18next';
import { digitsForStep, formatReadable } from '@/features/studio/vector/format';

const W = 340;
const H = 96;
const PAD = 22;
const AXIS_Y = 50;
/** Trục chạy từ −3 đến +3 độ lệch chuẩn; vạch ở mỗi đơn vị. */
const SPAN = 3;
const TICKS = [-2, -1, 0, 1, 2];

interface NumberLineProps {
  readonly original: number;
  readonly mean: number;
  readonly std: number;
  readonly label: string;
}

const xOf = (z: number) => PAD + ((Math.max(-SPAN, Math.min(SPAN, z)) + SPAN) / (2 * SPAN)) * (W - 2 * PAD);

/** Trục số của một cột: phía trên là đơn vị gốc, phía dưới là z; chấm là giá trị của dòng đang xem. */
export function NumberLine({ original, mean, std, label }: NumberLineProps) {
  const { t, i18n } = useTranslation();
  const tickDigits = digitsForStep(std);
  const fmtTick = (v: number) => v.toLocaleString(i18n.language, { maximumFractionDigits: tickDigits });
  const z = (original - mean) / std;
  const x = xOf(z);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-md" role="img" aria-label={label} data-testid="number-line">
      <line x1={PAD} y1={AXIS_Y} x2={W - PAD} y2={AXIS_Y} className="stroke-ink" />
      {TICKS.map((k) => (
        <g key={k}>
          <line x1={xOf(k)} y1={AXIS_Y - 5} x2={xOf(k)} y2={AXIS_Y + 5} className={k === 0 ? 'stroke-primary' : 'stroke-ink'} strokeWidth={k === 0 ? 2 : 1} />
          <text x={xOf(k)} y={AXIS_Y - 10} textAnchor="middle" className="fill-muted font-mono text-[10px]">{fmtTick(mean + k * std)}</text>
          <text x={xOf(k)} y={AXIS_Y + 18} textAnchor="middle" className={`font-mono text-[10px] ${k === 0 ? 'fill-primary' : 'fill-ink'}`}>{k}</text>
        </g>
      ))}
      <text x={xOf(0)} y={AXIS_Y + 32} textAnchor="middle" className="fill-primary text-[10px]">{t('vectorSteps.tabular.meanMark')}</text>
      <circle cx={x} cy={AXIS_Y} r={7} fill="var(--color-warning)" stroke="var(--color-ink)" />
      <text x={x} y={12} textAnchor="middle" className="fill-ink font-mono text-[11px] font-semibold">{formatReadable(original, i18n.language)}</text>
      <text x={x} y={H - 2} textAnchor="middle" className="fill-ink font-mono text-[11px] font-semibold">z = {formatReadable(z, i18n.language)}</text>
    </svg>
  );
}
