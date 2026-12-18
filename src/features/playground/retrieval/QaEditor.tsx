import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { QaPair } from '@/core/text/retrieval';
import { Plus, RotateCcw, Trash2 } from '@/ui/icons';
import { ANSWER_MAX_LENGTH, MAX_PAIRS, QUESTION_MAX_LENGTH } from './sample';

interface QaEditorProps {
  readonly pairs: readonly QaPair[];
  readonly onChange: (pairs: readonly QaPair[]) => void;
  readonly onReset: () => void;
}

/** Bộ hỏi–đáp của chatbot: xem, xóa, thêm cặp mới. Chatbot biết thêm ngay, không cần huấn luyện. */
export function QaEditor({ pairs, onChange, onReset }: QaEditorProps) {
  const { t } = useTranslation();
  const questionId = useId();
  const answerId = useId();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const isFull = pairs.length >= MAX_PAIRS;
  const canAdd = !isFull && question.trim() !== '' && answer.trim() !== '';

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!canAdd) return;
    onChange([...pairs, { question: question.trim(), answer: answer.trim() }]);
    setQuestion('');
    setAnswer('');
  };

  return (
    <section aria-labelledby="qa-title" className="lab-card space-y-3 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="qa-title" className="font-semibold">{t('playground.retrieval.pairsTitle', { count: pairs.length })}</h2>
        <button type="button" className="btn btn-ghost px-2 py-0.5 text-xs" onClick={onReset}>
          <RotateCcw />
          {t('playground.retrieval.resetPairs')}
        </button>
      </div>
      <p className="text-xs text-muted">{t('playground.retrieval.pairsNote')}</p>
      <ol className="max-h-72 space-y-2 overflow-y-auto text-sm" data-testid="qa-pairs">
        {pairs.map((p, i) => (
          <li key={`${i}-${p.question}`} className="flex items-start gap-2 border-b border-rule/60 pb-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{p.question}</p>
              <p className="text-muted">{p.answer}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost px-1.5 py-0.5"
              aria-label={t('playground.retrieval.removePair', { question: p.question })}
              onClick={() => onChange(pairs.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          </li>
        ))}
      </ol>
      <form className="space-y-2" onSubmit={add}>
        <label htmlFor={questionId} className="block text-sm font-medium">
          {t('playground.retrieval.newQuestion')}
          <input id={questionId} value={question} maxLength={QUESTION_MAX_LENGTH} onChange={(e) => setQuestion(e.target.value)} className="mt-1 w-full rounded border border-rule bg-paper px-2 py-1 font-normal" />
        </label>
        <label htmlFor={answerId} className="block text-sm font-medium">
          {t('playground.retrieval.newAnswer')}
          <textarea id={answerId} rows={2} value={answer} maxLength={ANSWER_MAX_LENGTH} onChange={(e) => setAnswer(e.target.value)} className="mt-1 w-full rounded border border-rule bg-paper px-2 py-1 font-normal" />
        </label>
        <button type="submit" className="btn btn-ghost text-sm" disabled={!canAdd}>
          <Plus />
          {t('playground.retrieval.addPair')}
        </button>
        {isFull && <p className="text-xs text-muted">{t('playground.retrieval.full', { max: MAX_PAIRS })}</p>}
      </form>
    </section>
  );
}
