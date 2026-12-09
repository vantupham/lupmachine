import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuditReport } from '@/core/data-audit/types';
import { useNotebook } from '@/features/notebook/NotebookContext';
import { DATA_AUDIT_NOTE_STEP } from '@/storage/schemas/notebook';
import { getErrorMessage } from '@/ui/error-message';
import { NotebookPen } from '@/ui/icons';
import { auditNoteText, auditTexts } from './audit-text';

interface SaveAuditNoteProps {
  readonly report: AuditReport;
  /** Lần phân tích của phiếu: phân tích lại thì thông báo "đã ghi" của phiếu cũ không hiện nữa. */
  readonly runId: number;
  readonly contexts?: readonly string[] | undefined;
}

type SaveState = { readonly runId: number } & ({ readonly kind: 'saving' } | { readonly kind: 'saved' } | { readonly kind: 'error'; readonly message: string });

/**
 * Nút "Ghi vào Sổ tay": chép bản tóm tắt phiếu vào một ghi chép riêng của dự án (không đè ghi chép bước 1),
 * để in cùng sổ tay và để giáo viên đọc trong bài nộp. Ghi lại thì thay bản cũ.
 */
export function SaveAuditNote({ report, runId, contexts }: SaveAuditNoteProps) {
  const { t, i18n } = useTranslation();
  const notebook = useNotebook();
  const [state, setState] = useState<SaveState | null>(null);
  // một lần ghi một lúc, kể cả khi đã phân tích lại trong lúc đang ghi: bản ghi sau luôn là bản cuối cùng
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  if (!notebook) return null;
  const current = state?.runId === runId ? state : null;

  const save = () => {
    if (isSavingRef.current) return;
    const text = auditNoteText(report, auditTexts(t, i18n, contexts), t);
    isSavingRef.current = true;
    setIsSaving(true);
    setState({ runId, kind: 'saving' });
    notebook.repository
      .save(notebook.projectId, DATA_AUDIT_NOTE_STEP, text)
      .then(
        () => {
          notebook.remember(DATA_AUDIT_NOTE_STEP, text);
          setState({ runId, kind: 'saved' });
        },
        (error: unknown) => {
          console.error('Không ghi được phiếu vào sổ tay', error);
          setState({ runId, kind: 'error', message: getErrorMessage(error) });
        },
      )
      .finally(() => {
        isSavingRef.current = false;
        setIsSaving(false);
      });
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" className="btn btn-ghost text-sm" disabled={isSaving} onClick={save}>
        <NotebookPen />
        {t('dataAudit.note.save')}
      </button>
      <p role="status" className="text-sm text-muted">
        {current?.kind === 'saved' && t('dataAudit.note.saved')}
      </p>
      {current?.kind === 'error' && <p role="alert" className="text-sm text-danger">{t('dataAudit.note.error', { message: current.message })}</p>}
    </div>
  );
}
