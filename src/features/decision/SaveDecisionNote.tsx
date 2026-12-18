import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotebook } from '@/features/notebook/NotebookContext';
import { getErrorMessage } from '@/ui/error-message';
import { NotebookPen } from '@/ui/icons';

interface SaveDecisionNoteProps {
  /** Bước ghi chép riêng trong sổ tay ('human-review' hoặc 'error-hunt'). */
  readonly step: string;
  /** Soạn bản tóm tắt lúc bấm nút, để luôn ghi đúng nhật ký đang có. */
  readonly getText: () => string;
  readonly disabled?: boolean;
}

type SaveState = { readonly kind: 'saved' } | { readonly kind: 'error'; readonly message: string };

/** Nút "Ghi vào Sổ tay" của bảng Người quyết định: ghi lại thì thay bản cũ. Không có sổ tay thì không hiện. */
export function SaveDecisionNote({ step, getText, disabled = false }: SaveDecisionNoteProps) {
  const { t } = useTranslation();
  const notebook = useNotebook();
  const [state, setState] = useState<SaveState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  if (!notebook) return null;

  const save = () => {
    if (isSavingRef.current) return;
    const text = getText();
    isSavingRef.current = true;
    setIsSaving(true);
    setState(null);
    notebook.repository
      .save(notebook.projectId, step, text)
      .then(
        () => {
          notebook.remember(step, text);
          setState({ kind: 'saved' });
        },
        (error: unknown) => {
          console.error('Không ghi được nhật ký quyết định vào sổ tay', error);
          setState({ kind: 'error', message: getErrorMessage(error) });
        },
      )
      .finally(() => {
        isSavingRef.current = false;
        setIsSaving(false);
      });
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" className="btn btn-ghost text-sm" disabled={disabled || isSaving} onClick={save}>
        <NotebookPen />
        {t('decision.note.save')}
      </button>
      <p role="status" className="text-sm text-muted">
        {state?.kind === 'saved' && t('decision.note.saved')}
      </p>
      {state?.kind === 'error' && <p role="alert" className="text-sm text-danger">{t('decision.note.error', { message: state.message })}</p>}
    </div>
  );
}
