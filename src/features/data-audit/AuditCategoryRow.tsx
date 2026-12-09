import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuditEvidence, AuditFinding, AuditParams, CategoryResult, CategoryStatus } from '@/core/data-audit/types';
import { ChevronDown, ChevronRight, CircleCheck, CircleDashed, OctagonAlert, TriangleAlert } from '@/ui/icons';
import { useModeStore } from '@/ui/mode-store';
import { STATUS_STYLE } from './audit-style';

interface AuditCategoryRowProps {
  readonly idPrefix: string;
  readonly result: CategoryResult;
  readonly renderEvidence: (evidence: AuditEvidence, finding: AuditFinding) => ReactNode;
  /**
   * Ngữ cảnh lời giải thích theo loại dự án, thử lần lượt (ví dụ ["audio", "sample"] → khóa *_audio, rồi *_sample);
   * không khóa nào có thì dùng lời gốc (của bảng số).
   */
  readonly contexts?: readonly string[] | undefined;
}

const STATUS_ICON: Record<CategoryStatus, typeof CircleCheck> = {
  ok: CircleCheck,
  warn: TriangleAlert,
  error: OctagonAlert,
  na: CircleDashed,
};

/** Số trong lời giải thích viết theo ngôn ngữ đang dùng (5,1 trong tiếng Việt), không nhóm hàng nghìn. */
export function formatParams(params: AuditParams, language: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).map(([k, v]) => [k, typeof v === 'number' ? v.toLocaleString(language, { maximumFractionDigits: 2, useGrouping: false }) : v]),
  );
}

/** Một nhóm lỗi: dòng tóm tắt (bấm để mở), rồi các phát hiện, bằng chứng, lý do và cách kiểm. */
export function AuditCategoryRow({ idPrefix, result, renderEvidence, contexts = [] }: AuditCategoryRowProps) {
  const { t, i18n } = useTranslation();
  const isExpert = useModeStore((s) => s.mode) === 'expert';
  const [isOpen, setIsOpen] = useState(result.status === 'error');
  const { category, status, findings, skip } = result;
  const Icon = STATUS_ICON[status];
  const bodyId = `${idPrefix}-${category}`;
  /** Ngữ cảnh đầu tiên có câu riêng cho khóa này. */
  const ctx = (key: string) => {
    const context = contexts.find((c) => i18n.exists(`${key}_${c}`));
    return context ? { context } : {};
  };
  const say = (key: string, params: AuditParams = {}) => t(key, { ...formatParams(params, i18n.language), ...ctx(key) });
  const text = (f: AuditFinding) => say(`dataAudit.findings.${f.code}`, f.params);
  const categoryText = (key: 'ok' | 'why' | 'methodExpert') => say(`dataAudit.categories.${category}.${key}`);
  const summary =
    findings[0] !== undefined
      ? text(findings[0])
      : skip
        ? say(`dataAudit.na.${skip.reason}`, skip.params)
        : categoryText('ok');

  return (
    <li data-testid={`audit-${category}`} data-status={status}>
      <button type="button" aria-expanded={isOpen} aria-controls={bodyId} onClick={() => setIsOpen(!isOpen)} className="flex w-full items-start gap-3 py-2 text-left hover:bg-surface focus-visible:bg-surface">
        <span className={`flex w-28 shrink-0 items-center gap-1 text-xs font-medium ${STATUS_STYLE[status].text}`}>
          <Icon />
          {t(`dataAudit.status.${status}`)}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-semibold">{t(`dataAudit.categories.${category}.name`)}</span>
          {!isOpen && <span className="block truncate text-muted">{summary}</span>}
        </span>
        {isOpen ? <ChevronDown /> : <ChevronRight />}
      </button>
      <div id={bodyId} hidden={!isOpen} className="space-y-2 pb-3 pl-3 text-sm sm:pl-31">
        {findings.length === 0 && <p>{summary}</p>}
        {findings.map((f, i) => (
          <FindingItem key={`${f.code}-${i}`} finding={f} text={text(f)} renderEvidence={renderEvidence} />
        ))}
        {category === 'label' && findings.length > 0 && <p className="text-xs text-muted">{t('dataAudit.suspect')}</p>}
        <p className="text-xs text-muted">
          <span className="font-medium">{t('dataAudit.why')}</span> {categoryText('why')}
        </p>
        {isExpert && (
          <p className="text-xs text-muted">
            <span className="font-medium">{t('dataAudit.method')}</span> {categoryText('methodExpert')}
          </p>
        )}
      </div>
    </li>
  );
}

interface FindingItemProps {
  readonly finding: AuditFinding;
  readonly text: string;
  readonly renderEvidence: (evidence: AuditEvidence, finding: AuditFinding) => ReactNode;
}

function FindingItem({ finding, text, renderEvidence }: FindingItemProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const border = finding.severity === 'error' ? 'border-danger' : 'border-warning';
  return (
    <div className={`space-y-1 border-l-4 pl-2 ${border}`} data-testid={`audit-finding-${finding.code}`}>
      <p>{text}</p>
      {finding.evidence.length > 0 && (
        <>
          <button type="button" aria-expanded={isOpen} className="text-xs text-primary hover:underline" onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? t('dataAudit.hideEvidence') : t('dataAudit.showEvidence', { count: finding.evidence.length })}
          </button>
          {isOpen && (
            <ul className="space-y-1">
              {finding.evidence.map((e) => (
                <li key={e.kind === 'pair' ? `${e.a}-${e.b}` : e.kind === 'column' ? `c-${e.name}` : e.id} className="flex flex-wrap items-center gap-2 text-xs">
                  {renderEvidence(e, finding)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
