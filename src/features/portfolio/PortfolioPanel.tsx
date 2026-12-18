import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSubmissionRepository } from '@/storage/repository-context';
import type { StoredSubmission } from '@/storage/repositories/submission-repository';
import type { Level } from '@/storage/schemas/grade';
import { fileSlug } from '@/core/file-name';
import { downloadBytes } from '@/ui/download';
import { getErrorMessage } from '@/ui/error-message';
import { buildPortfolios, classNames, criteriaReport, portfolioSheet } from './portfolio';
import { CriteriaReport } from './CriteriaReport';
import { PortfolioView } from './PortfolioView';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ALL = '';
const NONE: readonly StoredSubmission[] = [];

type Loaded = { readonly list: readonly StoredSubmission[] } | { readonly error: string } | null;

const tidyClass = (s: StoredSubmission) => s.submission.submitter.className.normalize('NFC').trim().replace(/\s+/g, ' ');

/** Hồ sơ học sinh (góc giáo viên): lọc theo lớp, báo cáo lớp theo tiêu chí, hồ sơ từng em, xuất Excel. */
export function PortfolioPanel() {
  const { t, i18n } = useTranslation();
  const repo = useSubmissionRepository();
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [className, setClassName] = useState(ALL);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    repo.listAll().then(
      (list) => isActive && setLoaded({ list }),
      (err: unknown) => {
        console.error('Không đọc được bài nộp cho hồ sơ học sinh', err);
        if (isActive) setLoaded({ error: getErrorMessage(err) });
      },
    );
    return () => {
      isActive = false;
    };
  }, [repo]);

  const all = loaded && 'list' in loaded ? loaded.list : NONE;
  const inClass = useMemo(() => (className === ALL ? all : all.filter((s) => tidyClass(s) === className)), [all, className]);
  const portfolios = useMemo(() => buildPortfolios(inClass), [inClass]);
  const report = useMemo(() => criteriaReport(inClass), [inClass]);
  const classes = useMemo(() => classNames(all), [all]);
  const selected = portfolios.find((p) => p.key === selectedKey) ?? null;

  if (loaded === null) return <p role="status" className="text-muted">{t('portfolio.loading')}</p>;
  if ('error' in loaded) return <p role="alert" className="rounded border border-danger p-3 text-sm text-danger">{t('portfolio.loadError', { message: loaded.error })}</p>;
  if (all.length === 0) return <p className="rounded border border-dashed border-rule p-6 text-muted">{t('portfolio.empty')}</p>;

  const handleExport = async () => {
    setExportError(null);
    try {
      const { writeXlsx } = await import('@/core/export/xlsx');
      const sheetName = className === ALL ? t('portfolio.sheetAll') : t('portfolio.sheetName', { className });
      const bytes = writeXlsx(
        portfolioSheet(portfolios, sheetName, {
          index: t('portfolio.index'),
          name: t('portfolio.name'),
          className: t('portfolio.classLabel'),
          level: (level: Level) => t(`grading.levels.${level}`),
          notGraded: t('portfolio.notGraded'),
          notSubmitted: '',
          formatNumber: (value) => value.toLocaleString(i18n.language, { maximumFractionDigits: 2 }),
        }),
      );
      downloadBytes(`${fileSlug(sheetName)}.xlsx`, bytes, XLSX_MIME);
    } catch (err: unknown) {
      setExportError(t('portfolio.exportError', { message: getErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <p className="mr-auto max-w-2xl text-sm text-muted">{t('portfolio.lead')}</p>
        <div>
          <label htmlFor="portfolio-class" className="mb-1 block text-sm font-medium">{t('portfolio.classLabel')}</label>
          <select
            id="portfolio-class"
            value={className}
            onChange={(e) => {
              setClassName(e.target.value);
              setSelectedKey(null);
            }}
            className="rounded border border-rule bg-paper px-3 py-2"
          >
            <option value={ALL}>{t('portfolio.allClasses')}</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c || '–'}</option>
            ))}
          </select>
        </div>
        <button type="button" onClick={() => void handleExport()} className="btn btn-primary text-sm">{t('portfolio.export')}</button>
      </div>
      {exportError && <p role="alert" className="text-sm text-danger">{exportError}</p>}
      <CriteriaReport rows={report} />
      <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
        <nav aria-labelledby="portfolio-students" className="lab-card space-y-2 p-4 print:hidden">
          <h2 id="portfolio-students" className="font-semibold">{t('portfolio.studentsTitle')}</h2>
          <ul className="space-y-1 text-sm">
            {portfolios.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  aria-pressed={p.key === selectedKey}
                  aria-label={t('portfolio.open', { name: p.name })}
                  onClick={() => setSelectedKey(p.key)}
                  className={`w-full rounded px-2 py-1 text-left ${p.key === selectedKey ? 'bg-ink text-paper' : 'hover:bg-surface'}`}
                >
                  {t('portfolio.studentOption', { name: p.name, count: p.entries.length })}
                  {className === ALL && p.className && <span className="text-xs opacity-70"> · {p.className}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {selected ? <PortfolioView portfolio={selected} /> : null}
      </div>
    </div>
  );
}

