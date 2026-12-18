import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { InlineClassName } from '@/features/studio/quick/InlineClassName';
import { DeletableThumb, DeleteClassButton } from '@/features/studio/quick/QuickDeleteButtons';
import { Plus } from '@/ui/icons';
import type { GroupSentence, TextGroup } from '../text-edit';
import { TEXT_SAMPLES, type TextSampleId } from '../text-samples';

/** Số câu mới nhất hiện ở mỗi nhóm, đủ để thấy vừa gõ gì và xóa câu gõ nhầm. */
const SENTENCES_SHOWN = 3;

interface TextQuickClassesProps {
  /** Các nhóm đã có câu (trong bảng) và các nhóm mới chưa có câu nào. */
  readonly groups: readonly TextGroup[];
  readonly hasTable: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly onAddSentence: (group: string, text: string) => Promise<boolean>;
  readonly onRename: (from: string, to: string) => Promise<boolean>;
  readonly sentencesOf: (group: string) => readonly GroupSentence[];
  readonly onDeleteGroup: (group: TextGroup) => void;
  readonly onDeleteSentence: (rowIndex: number) => void;
  readonly onAddGroup: () => void;
  readonly onLoadSample: (id: TextSampleId) => void;
}

/** Cột 1: mỗi nhóm một dòng: đổi tên, số câu, ô gõ câu mới (Enter để thêm). Chưa có bảng thì có bộ câu mẫu. */
export function TextQuickClasses(props: TextQuickClassesProps) {
  const { groups, hasTable, busy, error, onAddGroup, onLoadSample } = props;
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {!hasTable && (
        <div className="space-y-2">
          <p className="text-sm text-muted">{t('text.quick.empty')}</p>
          {TEXT_SAMPLES.map((s) => (
            <button key={s.id} type="button" disabled={busy} className="btn btn-ghost w-full justify-between text-left text-sm" onClick={() => onLoadSample(s.id)}>
              <span>{t(`text.samples.${s.id}`)}</span>
              <span className="font-mono text-xs text-muted">{t('text.data.sentenceCount', { n: s.sentences })}</span>
            </button>
          ))}
        </div>
      )}
      {groups.map((group, i) => (
        <GroupRow key={group.name} group={group} index={i} {...props} />
      ))}
      <button type="button" className="btn btn-ghost w-full justify-center border-dashed text-sm" disabled={busy} onClick={onAddGroup}>
        <Plus /> {t('text.editor.addClass')}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

type GroupRowProps = Pick<TextQuickClassesProps, 'busy' | 'onAddSentence' | 'onRename' | 'sentencesOf' | 'onDeleteGroup' | 'onDeleteSentence'> & {
  readonly group: TextGroup;
  readonly index: number;
};

function GroupRow({ group, index, busy, onAddSentence, onRename, sentencesOf, onDeleteGroup, onDeleteSentence }: GroupRowProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim() === '') return;
    if (await onAddSentence(group.name, draft)) setDraft('');
  };

  return (
    <div role="group" aria-label={group.name} data-flow-source="" className="border-t border-rule pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <InlineClassName name={group.name} markerIndex={index} onRename={(name) => onRename(group.name, name)} />
        <div className="flex shrink-0 items-center gap-1">
          <span className="font-mono text-xs text-muted">{t('text.data.sentenceCount', { n: group.count })}</span>
          <DeleteClassButton
            disabled={busy}
            label={t('audio.data.deleteClassAria', { name: group.name })}
            title={t('audio.data.deleteClass')}
            onClick={() => onDeleteGroup(group)}
          />
        </div>
      </div>
      <RecentSentences group={group.name} sentences={sentencesOf(group.name)} busy={busy} onDelete={onDeleteSentence} />
      <form onSubmit={(e) => void submit(e)} className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={t('text.quick.sentenceInput', { name: group.name })}
          placeholder={t('text.quick.placeholder')}
          className="min-w-0 flex-1 rounded border border-rule bg-paper px-2 py-1 text-sm"
        />
        <button type="submit" className="btn btn-ghost px-2.5 py-1 text-sm" disabled={busy || draft.trim() === ''} aria-label={t('text.quick.addAria', { name: group.name })}>
          <Plus /> {t('text.quick.add')}
        </button>
      </form>
    </div>
  );
}

interface RecentSentencesProps {
  readonly group: string;
  readonly sentences: readonly GroupSentence[];
  readonly busy: boolean;
  readonly onDelete: (rowIndex: number) => void;
}

/** Vài câu mới nhất của nhóm, mỗi câu có nút xóa. */
function RecentSentences({ group, sentences, busy, onDelete }: RecentSentencesProps) {
  const { t } = useTranslation();
  if (sentences.length === 0) return null;
  return (
    <ul aria-label={t('text.quick.sentencesLabel', { name: group })} className="mt-2 space-y-1">
      {sentences.slice(-SENTENCES_SHOWN).map((sentence) => (
        <DeletableThumb
          key={sentence.rowIndex}
          className="border-transparent bg-rule/30"
          disabled={busy}
          deleteLabel={t('text.quick.deleteSentenceAria', { text: sentence.text })}
          deleteTitle={t('text.quick.deleteSentence')}
          onDelete={() => onDelete(sentence.rowIndex)}
        >
          <p className="truncate py-0.5 pr-5 pl-2 text-xs" title={sentence.text}>
            {sentence.text}
          </p>
        </DeletableThumb>
      ))}
    </ul>
  );
}
