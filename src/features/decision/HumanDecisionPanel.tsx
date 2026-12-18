import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RangeField } from '@/features/playground/controls';
import { ClassMarker } from '@/ui/ClassMarker';
import { Trash2, User } from '@/ui/icons';
import {
  addDecision,
  DEFAULT_THRESHOLD,
  HUNT_GOAL,
  shortSample,
  suggestionOf,
  summarizeHunt,
  summarizeReview,
  type Decision,
  type DecisionMode,
} from './decision-log';
import { ERROR_HUNT_NOTE_STEP, HUMAN_REVIEW_NOTE_STEP, huntNoteText, reviewNoteText } from './decision-note';
import { decisionNoteTexts, formatPercent } from './decision-texts';
import { DecisionTable } from './DecisionTable';
import { HuntForm, ReviewForm } from './DecisionForms';
import { SaveDecisionNote } from './SaveDecisionNote';

interface HumanDecisionPanelProps {
  readonly classNames: readonly string[];
  /** Xác suất máy đoán cho mẫu đang thử; null khi chưa đoán được (ô nhập sai, chưa có ảnh…). */
  readonly proba: readonly number[] | null;
  /** Mô tả ngắn mẫu đang thử (câu đã gõ, giá trị các cột) để ghi vào nhật ký. */
  readonly sample?: string | undefined;
  /** Lời nhắc khi chưa có gợi ý để ghi, ví dụ camera đang chạy thì dừng hình trước. */
  readonly waitingHint?: string | undefined;
}

const MODES: readonly DecisionMode[] = ['review', 'hunt'];
const THRESHOLD_MIN = 0.5;
const THRESHOLD_MAX = 0.95;
const THRESHOLD_STEP = 0.05;

/**
 * "Người quyết định" ở bước Sử dụng: máy chỉ gợi ý kèm độ tin cậy, em chốt câu trả lời cuối (Duyệt kết quả),
 * hoặc em đi tìm mẫu làm máy đoán sai (Săn lỗi). Mỗi phần ghi được bản tóm tắt vào sổ tay.
 */
export function HumanDecisionPanel({ classNames, proba, sample, waitingHint }: HumanDecisionPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [mode, setMode] = useState<DecisionMode>('review');
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const [logs, setLogs] = useState<Readonly<Record<DecisionMode, readonly Decision[]>>>({ review: [], hunt: [] });
  const [lastHunt, setLastHunt] = useState<Decision | null>(null);
  const [reason, setReason] = useState('');
  const suggestion = proba ? suggestionOf(proba) : null;
  const decisions = logs[mode];
  const shortened = sample ? shortSample(sample) : '';

  const record = (final: number, tried?: string) => {
    if (!suggestion) return;
    const decision: Decision = {
      ...suggestion,
      final,
      ...(tried ? { tried } : {}),
      ...(shortened ? { sample: shortened } : {}),
    };
    setLogs((prev) => ({ ...prev, [mode]: addDecision(prev[mode], decision) }));
    if (mode === 'hunt') setLastHunt(decision);
  };

  const clear = () => {
    setLogs((prev) => ({ ...prev, [mode]: [] }));
    if (mode === 'hunt') setLastHunt(null);
  };

  const noteText = () =>
    mode === 'review'
      ? reviewNoteText(decisions, classNames, threshold, decisionNoteTexts(t))
      : huntNoteText(decisions, classNames, threshold, reason, decisionNoteTexts(t));

  return (
    <section aria-labelledby={titleId} className="lab-card space-y-4 p-4" data-testid="human-decision">
      <div className="space-y-1">
        <h3 id={titleId} className="flex items-center gap-2 font-semibold">
          <User aria-hidden="true" />
          {t('decision.title')}
        </h3>
        <p className="text-sm text-muted">{t('decision.lead')}</p>
      </div>

      <div role="group" aria-label={t('decision.modeLabel')} className="inline-flex rounded-lg border border-rule p-0.5">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-md px-3 py-1 text-sm ${mode === m ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}
          >
            {t(`decision.${m}.tab`)}
          </button>
        ))}
      </div>
      <p className="text-sm">{t(`decision.${mode}.lead`, { goal: HUNT_GOAL })}</p>

      <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
        <RangeField
          label={t('decision.threshold')}
          value={threshold}
          min={THRESHOLD_MIN}
          max={THRESHOLD_MAX}
          step={THRESHOLD_STEP}
          onChange={setThreshold}
          format={formatPercent}
          hint={t('decision.thresholdHint')}
        />
        <Suggestion classNames={classNames} suggestion={suggestion} threshold={threshold} waitingHint={waitingHint} />
      </div>

      {suggestion &&
        (mode === 'review' ? (
          <ReviewForm key={`${suggestion.suggested}|${shortened}`} classNames={classNames} suggested={suggestion.suggested} onRecord={(final) => record(final)} />
        ) : (
          <HuntForm classNames={classNames} suggested={suggestion.suggested} onRecord={(truth, tried) => record(truth, tried)} />
        ))}

      {mode === 'hunt' && lastHunt && (
        <p role="status" className={`text-sm font-medium ${lastHunt.final !== lastHunt.suggested ? 'text-warning' : 'text-muted'}`}>
          {t(lastHunt.final !== lastHunt.suggested ? 'decision.hunt.fooled' : 'decision.hunt.notFooled')}
        </p>
      )}

      {decisions.length > 0 && (
        <div className="space-y-3">
          <Summary mode={mode} decisions={decisions} threshold={threshold} />
          <DecisionTable mode={mode} decisions={decisions} classNames={classNames} threshold={threshold} />
          {mode === 'hunt' && <ReasonField value={reason} onChange={setReason} />}
          <div className="flex flex-wrap items-center gap-3">
            <SaveDecisionNote step={mode === 'review' ? HUMAN_REVIEW_NOTE_STEP : ERROR_HUNT_NOTE_STEP} getText={noteText} />
            <button type="button" className="btn btn-ghost text-sm" onClick={clear}>
              <Trash2 />
              {t('decision.clear')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

interface SuggestionProps {
  readonly classNames: readonly string[];
  readonly suggestion: ReturnType<typeof suggestionOf>;
  readonly threshold: number;
  readonly waitingHint?: string | undefined;
}

function Suggestion({ classNames, suggestion, threshold, waitingHint }: SuggestionProps) {
  const { t } = useTranslation();
  if (!suggestion) return <p className="text-sm text-muted">{waitingHint ?? t('decision.noSuggestion')}</p>;
  const isSure = suggestion.confidence >= threshold;
  return (
    <div className="space-y-1" data-testid="decision-suggestion">
      <p className="text-base">
        <ClassMarker index={suggestion.suggested} className="mr-1" />
        {t('decision.suggestion', { cls: classNames[suggestion.suggested], confidence: formatPercent(suggestion.confidence) })}
      </p>
      <p className={`text-sm ${isSure ? 'text-muted' : 'font-medium text-warning'}`}>{t(isSure ? 'decision.sure' : 'decision.unsure')}</p>
    </div>
  );
}

function Summary({ mode, decisions, threshold }: { readonly mode: DecisionMode; readonly decisions: readonly Decision[]; readonly threshold: number }) {
  const { t } = useTranslation();
  if (mode === 'review') {
    return <p className="text-sm" data-testid="decision-summary">{t('decision.review.summary', { ...summarizeReview(decisions, threshold) })}</p>;
  }
  const s = summarizeHunt(decisions, threshold);
  return (
    <div className="space-y-1" data-testid="decision-summary">
      <p className="text-sm">{t('decision.hunt.progress', { fooled: s.fooled, goal: HUNT_GOAL, tries: s.tries })}</p>
      {s.fooled >= HUNT_GOAL && <p className="text-sm font-medium text-primary-ink">{t('decision.hunt.goalReached')}</p>}
      {s.fooledConfident > 0 && <p className="text-sm text-muted">{t('decision.hunt.confidentNote', { count: s.fooledConfident })}</p>}
    </div>
  );
}

function ReasonField({ value, onChange }: { readonly value: string; readonly onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{t('decision.hunt.reason')}</label>
      <textarea
        id={id}
        rows={2}
        value={value}
        maxLength={500}
        placeholder={t('decision.hunt.reasonPlaceholder')}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded border border-rule bg-paper p-2 text-sm"
      />
    </div>
  );
}
