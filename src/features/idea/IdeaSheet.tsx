import { useCallback, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotebook, type NotebookContextValue } from '@/features/notebook/NotebookContext';
import { NOTE_TEXT_MAX_LENGTH } from '@/storage/schemas/notebook';
import { AutosaveStatus } from '@/ui/AutosaveStatus';
import { ChevronDown, ChevronUp, Lightbulb } from '@/ui/icons';
import { useAutosave } from '@/ui/useAutosave';
import { filledIdeaCount, IDEA_FIELDS, ideaStep, type IdeaField } from './idea-fields';

/** Phiếu ý tưởng ở đầu trang dự án: chưa điền đủ thì mở sẵn, đủ rồi thì thu gọn. */
export function IdeaSheet() {
  const notebook = useNotebook();
  if (!notebook || notebook.status === 'loading') return null;
  return <IdeaBox key={notebook.projectId} notebook={notebook} />;
}

function IdeaBox({ notebook }: { readonly notebook: NotebookContextValue }) {
  const { t } = useTranslation();
  const id = useId();
  const [filled, setFilled] = useState(() => filledIdeaCount(notebook.textOf));
  const [isOpen, setIsOpen] = useState(() => filled < IDEA_FIELDS.length);

  return (
    <section aria-labelledby={`${id}-title`} className="rounded border border-dashed border-rule p-3" data-testid="idea-sheet">
      <h2 id={`${id}-title`} className="sr-only">{t('idea.title')}</h2>
      <button type="button" aria-expanded={isOpen} aria-controls={`${id}-body`} onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 text-sm font-medium">
        <Lightbulb />
        {t('idea.title')}
        <span className="font-normal text-muted">· {t('idea.progress', { filled, total: IDEA_FIELDS.length })}</span>
        {isOpen ? <ChevronUp /> : <ChevronDown />}
      </button>
      {/* Thu gọn bằng hidden để ô đang gõ dở vẫn giữ chữ và tự lưu. */}
      <div id={`${id}-body`} hidden={!isOpen} className="mt-3 space-y-3">
        <p className="text-sm text-muted">{t('idea.lead')}</p>
        {IDEA_FIELDS.map((field) => (
          <IdeaInput key={field} notebook={notebook} field={field} onChange={() => setFilled(filledIdeaCount(notebook.textOf))} />
        ))}
      </div>
    </section>
  );
}

interface IdeaInputProps {
  readonly notebook: NotebookContextValue;
  readonly field: IdeaField;
  readonly onChange: () => void;
}

function IdeaInput({ notebook, field, onChange }: IdeaInputProps) {
  const { t } = useTranslation();
  const id = useId();
  const step = ideaStep(field);
  const { projectId, repository, status } = notebook;
  const [text, setText] = useState(() => notebook.textOf(step));
  const save = useCallback((value: string) => repository.save(projectId, step, value), [repository, projectId, step]);
  const autosave = useAutosave(save);

  return (
    <div className="text-sm">
      <label htmlFor={id} className="mb-1 block font-medium">{t(`idea.fields.${field}.question`)}</label>
      <textarea
        id={id}
        value={text}
        rows={2}
        maxLength={NOTE_TEXT_MAX_LENGTH}
        disabled={status !== 'ready'}
        placeholder={t(`idea.fields.${field}.placeholder`)}
        onChange={(e) => {
          setText(e.target.value);
          notebook.remember(step, e.target.value);
          autosave.schedule(e.target.value);
          onChange();
        }}
        onBlur={() => void autosave.flush()}
        className="w-full rounded border border-rule bg-paper p-2 text-ink"
      />
      <AutosaveStatus state={autosave.state} />
    </div>
  );
}
