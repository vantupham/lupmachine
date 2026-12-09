import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuditEvidence, AuditFinding, AuditReport, AuditVerdict } from '@/core/data-audit/types';
import { CircleCheck, OctagonAlert, ScanSearch, TriangleAlert } from '@/ui/icons';
import { AuditCategoryRow } from './AuditCategoryRow';
import { SaveAuditNote } from './SaveAuditNote';
import { STATUS_STYLE } from './audit-style';
import type { AuditCompute, DataAuditState } from './useDataAudit';

interface DataAuditPanelProps {
  /** Tiền tố id duy nhất trên trang (một dự án có thể hiện phiếu ở khối làm nhanh hoặc ở bước 1). */
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  /** null khi chưa đủ dữ liệu để phân tích (nút bị tắt). */
  readonly compute: AuditCompute | null;
  readonly renderEvidence: (evidence: AuditEvidence, finding: AuditFinding) => ReactNode;
  /** Ngữ cảnh lời giải thích, thử lần lượt (xem AuditCategoryRow). */
  readonly contexts?: readonly string[];
  /** Tiến độ khi phân tích cần chuẩn bị trước (ví dụ "Đang trích đặc trưng 12/40 ảnh"). */
  readonly progress?: ReactNode;
  /** Dòng thông báo thêm (ví dụ "Đã xóa dòng 12. Hoàn tác"). */
  readonly notice?: ReactNode;
}

const VERDICT_STYLE: Record<AuditVerdict, { readonly border: string; readonly Icon: typeof CircleCheck }> = {
  ready: { border: 'border-primary', Icon: CircleCheck },
  'fix-soon': { border: 'border-warning', Icon: TriangleAlert },
  'fix-first': { border: 'border-danger', Icon: OctagonAlert },
};

/**
 * Nút "Phân tích lỗi" và phiếu sức khỏe dữ liệu: kết luận chung, dải 8 ô màu theo nhóm,
 * rồi từng nhóm với lời giải thích, bằng chứng và cách sửa. Phần bằng chứng do từng Studio vẽ.
 */
export function DataAuditPanel({ idPrefix, audit, compute, renderEvidence, contexts, progress, notice }: DataAuditPanelProps) {
  const { t } = useTranslation();
  const { report } = audit;
  const titleId = `${idPrefix}-title`;

  return (
    <section aria-labelledby={titleId} className="space-y-3" data-testid="data-audit">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" className="btn btn-ghost" disabled={compute === null || audit.isRunning} onClick={() => compute && audit.run(compute)}>
          <ScanSearch />
          {t(report ? 'dataAudit.rerun' : 'dataAudit.run')}
        </button>
        <p className="text-sm text-muted">{t('dataAudit.hint')}</p>
      </div>
      {audit.isRunning && progress}
      {audit.error && <p role="alert" className="text-sm text-danger">{audit.error}</p>}
      {notice}
      <div role="status">{audit.isStale && <p className="border-l-4 border-warning pl-2 text-sm">{t('dataAudit.stale')}</p>}</div>
      {report ? (
        <div className={`lab-card space-y-3 p-4 ${audit.isStale ? 'opacity-70' : ''}`}>
          <Verdict report={report} titleId={titleId} />
          <ul className="divide-y divide-rule">
            {report.categories.map((c) => (
              <AuditCategoryRow key={`${audit.runId}-${c.category}`} idPrefix={idPrefix} result={c} renderEvidence={renderEvidence} contexts={contexts} />
            ))}
          </ul>
          {!audit.isStale && <SaveAuditNote report={report} runId={audit.runId} contexts={contexts} />}
        </div>
      ) : (
        <h3 id={titleId} className="sr-only">{t('dataAudit.title')}</h3>
      )}
    </section>
  );
}

function Verdict({ report, titleId }: { readonly report: AuditReport; readonly titleId: string }) {
  const { t } = useTranslation();
  const { border, Icon } = VERDICT_STYLE[report.verdict];
  return (
    <div className={`space-y-2 border-l-4 pl-3 ${border}`}>
      <h3 id={titleId} className="text-xs text-muted">{t('dataAudit.title')}</h3>
      <p className="flex items-center gap-2 text-lg font-semibold" data-testid="audit-verdict">
        <Icon />
        {t(`dataAudit.verdict.${report.verdict}`)}
      </p>
      <p className="text-sm">{t(`dataAudit.verdictNote.${report.verdict}`)}</p>
      <div className="flex items-center gap-3">
        <ol className="flex h-2 w-full max-w-xs gap-0.5" aria-hidden="true">
          {report.categories.map((c) => (
            <li key={c.category} className={`flex-1 rounded-sm ${STATUS_STYLE[c.status].bar}`} title={`${t(`dataAudit.categories.${c.category}.name`)}: ${t(`dataAudit.status.${c.status}`)}`} />
          ))}
        </ol>
        <span className="shrink-0 font-mono text-xs text-muted">{t('dataAudit.measured', { measured: report.measured })}</span>
      </div>
    </div>
  );
}
