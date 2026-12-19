import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { ClassMarker } from '@/ui/ClassMarker';
import { useModeStore } from '@/ui/mode-store';
import { MAYBE_PROBABILITY, SURE_PROBABILITY } from './score-text';

interface ProbaBarsProps {
  readonly classNames: readonly string[];
  /** Xác suất (0–1) theo đúng thứ tự classNames. */
  readonly probabilities: ArrayLike<number>;
}

/** Kết quả "Máy đoán": mỗi lớp một thanh phần trăm, lớp máy chọn đứng đầu. */
export function ProbaBars({ classNames, probabilities }: ProbaBarsProps) {
  const { t } = useTranslation();
  const isYoung = useModeStore((s) => s.isYoung);
  const rows = classNames
    .map((name, index) => ({ name, index, percent: Math.round((probabilities[index] ?? 0) * 100) }))
    .sort((a, b) => b.percent - a.percent);
  const top = rows[0];

  return (
    <>
    {isYoung && top && <p className="text-base font-semibold" data-testid="young-verdict">{youngVerdict(t, top.name, top.percent / 100)}</p>}
    <ul aria-label={t('project.quick.resultLabel')} className="space-y-2">
      {rows.map(({ name, index, percent }, rank) => (
        <li key={index} className="text-sm">
          <div className="flex justify-between gap-2">
            <span className={rank === 0 ? 'font-semibold' : ''}>
              <ClassMarker index={index} className="mr-1.5" />
              {name}
            </span>
            <span className={isYoung ? 'sr-only' : 'font-mono'}>{percent}%</span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2.5 overflow-hidden rounded-full bg-rule/70">
            <div className={`h-full rounded-full ${rank === 0 ? 'bg-primary' : 'bg-muted/60'}`} style={{ width: `${percent}%` }} />
          </div>
        </li>
      ))}
    </ul>
    </>
  );
}

/** Lớp nhỏ: nói bằng lời máy chắc tới đâu thay cho con số. */
function youngVerdict(t: TFunction, name: string, probability: number): string {
  if (probability >= SURE_PROBABILITY) return t('project.quick.young.sure', { name });
  if (probability >= MAYBE_PROBABILITY) return t('project.quick.young.maybe', { name });
  return t('project.quick.young.unsure');
}
