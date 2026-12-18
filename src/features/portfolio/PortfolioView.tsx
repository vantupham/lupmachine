import { useTranslation } from 'react-i18next';
import { StudentWorkView } from '@/features/grading/StudentWorkView';
import { formatScore } from '@/features/grading/GradeForm';
import type { PortfolioEntry, PortfolioResult, StudentPortfolio } from './portfolio';

/** Hồ sơ một học sinh: từng bài theo thời gian, kết quả, nhận xét, khai báo dùng AI, phản tư. In được. */
export function PortfolioView({ portfolio }: { readonly portfolio: StudentPortfolio }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="portfolio-title" className="lab-card space-y-4 p-5 print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h2 id="portfolio-title" className="text-xl font-semibold">{t('portfolio.profileTitle', { name: portfolio.name })}</h2>
          <p className="text-sm text-muted">{t('portfolio.classMeta', { className: portfolio.className || '–', count: portfolio.entries.length })}</p>
        </div>
        <button type="button" onClick={() => window.print()} className="btn btn-ghost text-sm print:hidden">{t('portfolio.print')}</button>
      </div>
      <ol className="space-y-4">
        {portfolio.entries.map((entry) => (
          <EntryCard key={entry.submissionId} entry={entry} />
        ))}
      </ol>
    </section>
  );
}

function EntryCard({ entry }: { readonly entry: PortfolioEntry }) {
  const { t, i18n } = useTranslation();
  return (
    <li className="space-y-3 rounded border border-rule p-4 print:break-inside-avoid">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="mr-auto font-semibold">{entry.title}</h3>
        <span className="text-xs text-muted">{t('portfolio.submittedAt', { date: new Date(entry.submittedAt).toLocaleDateString(i18n.language) })}</span>
      </div>
      {entry.groupMembers.length > 0 && <p className="text-xs text-muted">{t('portfolio.groupWith', { names: entry.groupMembers.join(', ') })}</p>}
      <ResultView result={entry.result} />
      <div>
        <p className="text-sm font-medium">{t('portfolio.comment')}</p>
        <p className="whitespace-pre-wrap text-sm">{entry.comment || t('portfolio.noComment')}</p>
      </div>
      <StudentWorkView submission={{ aiUse: entry.aiUse, reflection: entry.reflection }} headingLevel={4} />
    </li>
  );
}

function ResultView({ result }: { readonly result: PortfolioResult }) {
  const { t, i18n } = useTranslation();
  if (result.kind === 'points') {
    return (
      <p className="text-sm">
        <span className="font-medium">{t('portfolio.result')}: </span>
        {result.total === null ? t('portfolio.notGraded') : <span className="font-mono">{`${formatScore(result.total, i18n.language)}/${result.max}`}</span>}
      </p>
    );
  }
  return (
    <div className="text-sm">
      <p>
        <span className="font-medium">{t('portfolio.result')}: </span>
        {result.overall === null ? t('portfolio.notGraded') : t(`grading.levels.${result.overall}`)}
      </p>
      <dl className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {result.criteria.map((c, i) => (
          <div key={i} className="flex justify-between gap-2 border-b border-rule py-1">
            <dt>{c.criterion}</dt>
            <dd className="text-muted">{c.level === null ? '–' : t(`grading.levels.${c.level}`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
