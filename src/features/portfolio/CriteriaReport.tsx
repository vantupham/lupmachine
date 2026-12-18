import { useTranslation } from 'react-i18next';
import { LEVELS } from '@/storage/schemas/grade';
import type { CriterionLevelRow } from './portfolio';

const LEVELS_HIGH_FIRST = [...LEVELS].reverse();

/** Bảng lớp theo tiêu chí: số học sinh ở từng mức. */
export function CriteriaReport({ rows }: { readonly rows: readonly CriterionLevelRow[] }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="criteria-report-title" className="lab-card space-y-3 p-5 print:hidden">
      <h2 id="criteria-report-title" className="text-xl font-semibold">{t('portfolio.reportTitle')}</h2>
      <p className="text-xs text-muted">{t('portfolio.reportNote')}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t('portfolio.reportEmpty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm" data-testid="criteria-report">
            <thead>
              <tr className="border-b border-rule text-left">
                <th scope="col" className="py-2 pr-3">{t('portfolio.criterion')}</th>
                {LEVELS_HIGH_FIRST.map((level) => (
                  <th key={level} scope="col" className="py-2 pr-3 text-right">{t(`grading.levels.${level}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.criterion} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">{row.criterion}</th>
                  {LEVELS_HIGH_FIRST.map((level) => (
                    <td key={level} className="py-2 pr-3 text-right font-mono">{row.counts[level]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
