import { useTranslation } from 'react-i18next';
import { isOverridden, type Decision, type DecisionMode } from './decision-log';
import { formatPercent } from './decision-texts';

interface DecisionTableProps {
  readonly mode: DecisionMode;
  readonly decisions: readonly Decision[];
  readonly classNames: readonly string[];
  readonly threshold: number;
}

/** Nhật ký các lần duyệt hoặc các lần thử; dòng em sửa máy (hoặc lừa được máy) được tô nổi. */
export function DecisionTable({ mode, decisions, classNames, threshold }: DecisionTableProps) {
  const { t } = useTranslation();
  const name = (k: number) => classNames[k] ?? `#${k + 1}`;
  const isHunt = mode === 'hunt';

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" data-testid={`decision-log-${mode}`}>
        <caption className="sr-only">{t(`decision.${mode}.logCaption`)}</caption>
        <thead>
          <tr className="border-b border-rule text-left text-xs text-muted">
            <th scope="col" className="py-1 pr-2">#</th>
            <th scope="col" className="py-1 pr-2">{t(isHunt ? 'decision.columns.tried' : 'decision.columns.sample')}</th>
            <th scope="col" className="py-1 pr-2">{t('decision.columns.machine')}</th>
            <th scope="col" className="py-1 pr-2 text-right">{t('decision.columns.confidence')}</th>
            <th scope="col" className="py-1">{t(isHunt ? 'decision.columns.truth' : 'decision.columns.final')}</th>
          </tr>
        </thead>
        <tbody>
          {decisions.map((d, i) => {
            const changed = isOverridden(d);
            return (
              <tr key={i} className={`border-b border-rule/60 ${changed ? 'bg-highlight/40' : ''}`}>
                <td className="py-1 pr-2 font-mono">{i + 1}</td>
                <td className="max-w-[16rem] truncate py-1 pr-2" title={isHunt ? d.tried : d.sample}>{(isHunt ? d.tried : d.sample) || '–'}</td>
                <td className="py-1 pr-2">{name(d.suggested)}</td>
                <td className={`py-1 pr-2 text-right font-mono ${d.confidence < threshold ? 'text-muted' : ''}`}>{formatPercent(d.confidence)}</td>
                <td className="py-1">
                  {name(d.final)}
                  {changed && <span className="ml-1 text-xs font-medium text-warning">{t(isHunt ? 'decision.hunt.fooledTag' : 'decision.review.overriddenTag')}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
