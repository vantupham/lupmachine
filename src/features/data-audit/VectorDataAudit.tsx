import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuditEvidence } from '@/core/data-audit/types';
import { getErrorMessage } from '@/ui/error-message';
import { Trash2 } from '@/ui/icons';
import { DataAuditPanel } from './DataAuditPanel';
import type { AuditCompute, DataAuditState } from './useDataAudit';

interface VectorDataAuditProps {
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  readonly compute: AuditCompute | null;
  /** Ngữ cảnh lời giải thích, thử lần lượt (ví dụ ["audio", "sample"]). */
  readonly contexts: readonly string[];
  /** Hình thu nhỏ của một mẫu (nghe được / xem được); null khi mẫu không còn. */
  readonly renderSample: (id: string) => ReactNode;
  /** Xóa một mẫu; trả về true nếu xong. */
  readonly onDelete: (id: string) => Promise<boolean>;
  /** Tiến độ khi phân tích cần chuẩn bị trước (ảnh: trích đặc trưng, đo điểm ảnh). */
  readonly progress?: ReactNode;
  /** Thông báo thêm của từng Studio (ví dụ không tải được mô hình). */
  readonly notice?: ReactNode;
}

/**
 * "Phân tích lỗi" cho Studio âm thanh / tư thế: bằng chứng là mẫu (hoặc cặp mẫu Huấn luyện – Kiểm tra),
 * sửa bằng xóa mẫu. Phiếu cũ (dữ liệu đã đổi) không cho xóa theo bằng chứng cũ.
 */
export function VectorDataAudit({ idPrefix, audit, compute, contexts, renderSample, onDelete, progress, notice: extraNotice }: VectorDataAuditProps) {
  const { t } = useTranslation();
  const [isDeleting, setIsDeleting] = useState(false);
  /** "Đã xóa mẫu" gắn với lần phân tích lúc xóa: phân tích lại thì không hiện lại nữa. */
  const [deletedInRun, setDeletedInRun] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canAct = !audit.isStale && !isDeleting;

  const remove = async (id: string) => {
    if (!canAct) return;
    setIsDeleting(true);
    setError(null);
    try {
      if (await onDelete(id)) setDeletedInRun(audit.runId);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const deleteButton = (id: string) =>
    canAct ? (
      <button type="button" className="inline-flex items-center gap-1 text-danger hover:underline" onClick={() => void remove(id)}>
        <Trash2 /> {t('dataAudit.sample.deleteSample')}
      </button>
    ) : null;

  const shown = (id: string) => (audit.isStale ? null : (renderSample(id) ?? <span className="text-muted">{t('dataAudit.sample.gone')}</span>));

  const renderEvidence = (e: AuditEvidence) => {
    if (e.kind === 'column') return null;
    if (e.kind === 'pair') {
      return (
        <span className="flex flex-wrap items-center gap-3">
          <span className="sr-only">{t('dataAudit.sample.pair')}</span>
          <span className="flex items-center gap-1">
            <span className="text-xs text-muted">{t('dataAudit.sample.train')}</span>
            {shown(e.a)}
          </span>
          <span className="flex items-center gap-1">
            <span className="text-xs text-muted">{t('dataAudit.sample.test')}</span>
            {shown(e.b)}
          </span>
          {deleteButton(e.b)}
        </span>
      );
    }
    return (
      <span className="flex flex-wrap items-center gap-3">
        {shown(e.id)}
        {deleteButton(e.id)}
      </span>
    );
  };

  const notice = (
    <>
      {extraNotice}
      {error && <p role="alert" className="text-sm text-danger">{t('tabular.saveError', { message: error })}</p>}
      <div role="status" className="text-sm">
        {deletedInRun === audit.runId && audit.isStale && <p>{t('dataAudit.sample.deleted')}</p>}
      </div>
    </>
  );

  return <DataAuditPanel idPrefix={idPrefix} audit={audit} compute={compute} renderEvidence={renderEvidence} contexts={contexts} progress={progress} notice={notice} />;
}
