import { useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { buildIndex, DEFAULT_MIN_SCORE, QUESTION_WORDS, rankMatches, reply, sharedTerms, unknownTerms, type QaPair, type Reply } from '@/core/text/retrieval';
import { Bot, User } from '@/ui/icons';
import { ControlPanel, RangeField } from '../controls';
import { QaEditor } from './QaEditor';
import { QUESTION_MAX_LENGTH, SAMPLE_PAIRS } from './sample';

/** Số câu hỏi gần nhất hiện trong phần "Máy tìm thế nào". */
const TOP_MATCHES = 3;
/** Vài từ để hỏi đưa ra làm ví dụ trong lời giải thích. */
const STOP_WORD_EXAMPLES = QUESTION_WORDS.slice(0, 6).join(', ');
/** Giữ tối đa chừng này lượt hỏi đáp trên màn hình. */
const MAX_TURNS = 20;

interface Turn {
  readonly id: number;
  readonly query: string;
  readonly reply: Reply;
}

/** Chatbot truy xuất: hỏi, máy tìm câu hỏi gần nhất trong bộ hỏi–đáp, và cho thấy vì sao chọn câu đó. */
export function RetrievalPlayground() {
  const { t } = useTranslation();
  const inputId = useId();
  const [pairs, setPairs] = useState<readonly QaPair[]>(SAMPLE_PAIRS);
  const [minScore, setMinScore] = useState(DEFAULT_MIN_SCORE);
  const [ignoreQuestionWords, setIgnoreQuestionWords] = useState(true);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const index = useMemo(() => buildIndex(pairs, ignoreQuestionWords ? QUESTION_WORDS : []), [pairs, ignoreQuestionWords]);
  const last = turns.at(-1);

  const ask = (e: FormEvent) => {
    e.preventDefault();
    const query = draft.trim();
    if (!query) return;
    setTurns((prev) => [...prev, { id: (prev.at(-1)?.id ?? 0) + 1, query, reply: reply(index, query, minScore) }].slice(-MAX_TURNS));
    setDraft('');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <section aria-labelledby="chat-title" className="lab-card space-y-3 p-4">
          <h2 id="chat-title" className="font-semibold">{t('playground.retrieval.chatTitle')}</h2>
          <ol className="max-h-96 space-y-3 overflow-y-auto" aria-live="polite" data-testid="chat-log">
            {turns.length === 0 && <li className="text-sm text-muted">{t('playground.retrieval.empty')}</li>}
            {turns.map((turn) => (
              <li key={turn.id} className="space-y-2">
                <p className="flex items-start justify-end gap-2">
                  <span className="rounded-lg bg-ink px-3 py-1.5 text-paper"><span className="sr-only">{t('playground.retrieval.you')} </span>{turn.query}</span>
                  <User aria-hidden="true" className="mt-1.5 shrink-0" />
                </p>
                <p className="flex items-start gap-2">
                  <Bot aria-hidden="true" className="mt-1.5 shrink-0" />
                  <span className="rounded-lg border border-rule bg-surface px-3 py-1.5" data-testid="bot-reply">
                    <span className="sr-only">{t('playground.retrieval.bot')} </span>
                    {turn.reply.kind === 'answer' ? turn.reply.answer : t('playground.retrieval.unknown')}
                  </span>
                </p>
              </li>
            ))}
          </ol>
          <form className="flex gap-2" onSubmit={ask}>
            <label htmlFor={inputId} className="sr-only">{t('playground.retrieval.ask')}</label>
            <input
              id={inputId}
              value={draft}
              maxLength={QUESTION_MAX_LENGTH}
              placeholder={t('playground.retrieval.askPlaceholder')}
              onChange={(e) => setDraft(e.target.value)}
              className="min-w-0 flex-1 rounded border border-rule bg-paper px-2 py-1"
            />
            <button type="submit" className="btn btn-primary text-sm" disabled={!draft.trim()}>{t('playground.retrieval.send')}</button>
          </form>
        </section>
        {last && <HowItFound key={last.id} pairs={pairs} query={last.query} reply={last.reply} index={index} minScore={minScore} />}
      </div>

      <div className="space-y-4">
        <ControlPanel>
          <RangeField
            label={t('playground.retrieval.minScore')}
            value={minScore}
            min={0.05}
            max={0.9}
            step={0.05}
            onChange={setMinScore}
            format={(v) => v.toFixed(2)}
            hint={t('playground.retrieval.minScoreHint')}
          />
          <div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={ignoreQuestionWords} onChange={(e) => setIgnoreQuestionWords(e.target.checked)} />
              {t('playground.retrieval.stopWords')}
            </label>
            <p className="text-xs text-muted">{t('playground.retrieval.stopWordsHint', { words: STOP_WORD_EXAMPLES })}</p>
          </div>
        </ControlPanel>
        <QaEditor pairs={pairs} onChange={setPairs} onReset={() => setPairs(SAMPLE_PAIRS)} />
      </div>
    </div>
  );
}

interface HowItFoundProps {
  readonly pairs: readonly QaPair[];
  readonly query: string;
  readonly reply: Reply;
  readonly index: ReturnType<typeof buildIndex>;
  readonly minScore: number;
}

/**
 * Máy tìm thế nào cho câu hỏi mới nhất: các câu gần nhất kèm điểm cosin và các từ chung làm nên điểm đó.
 * Tính lại theo bộ hỏi–đáp hiện tại, nên sửa bộ thì thấy ngay điểm đổi ra sao.
 */
function HowItFound({ pairs, query, reply: answered, index, minScore }: HowItFoundProps) {
  const { t } = useTranslation();
  const matches = rankMatches(index, query).slice(0, TOP_MATCHES);
  const best = matches[0];
  const shared = best ? sharedTerms(index, query, best.index) : [];
  const unknown = unknownTerms(index, query);

  return (
    <section aria-labelledby="how-title" className="lab-card space-y-3 p-4" data-testid="how-it-found">
      <h2 id="how-title" className="font-semibold">{t('playground.retrieval.howTitle', { query })}</h2>
      <p className="text-sm">
        {answered.kind === 'answer'
          ? t('playground.retrieval.answered', { score: answered.match.score.toFixed(2), min: minScore.toFixed(2) })
          : t('playground.retrieval.notAnswered', { score: (answered.best?.score ?? 0).toFixed(2), min: minScore.toFixed(2) })}
      </p>
      <ol className="space-y-1" aria-label={t('playground.retrieval.nearest')}>
        {matches.map((m) => (
          <li key={m.index} className="grid grid-cols-[1fr_8rem_3rem] items-center gap-2 text-sm">
            <span className="truncate" title={pairs[m.index]?.question}>{pairs[m.index]?.question}</span>
            <span className="h-2 rounded bg-primary" style={{ width: `${Math.max(m.score, 0) * 100}%` }} aria-hidden="true" />
            <span className="text-right font-mono">{m.score.toFixed(2)}</span>
          </li>
        ))}
      </ol>
      {shared.length > 0 ? (
        <p className="text-sm" data-testid="shared-terms">
          {t('playground.retrieval.shared')}{' '}
          {shared.map((s) => (
            <mark key={s.term} className="mr-1 rounded bg-highlight/60 px-1 font-mono">{s.term} +{s.contribution.toFixed(2)}</mark>
          ))}
        </p>
      ) : (
        <p className="text-sm text-muted">{t('playground.retrieval.noShared')}</p>
      )}
      {unknown.length > 0 && <p className="text-sm text-muted">{t('playground.retrieval.unknownWords', { words: unknown.join(', ') })}</p>}
    </section>
  );
}
