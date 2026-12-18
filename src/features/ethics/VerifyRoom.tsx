import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CLAIM_KINDS, VERIFY_CASES, VERIFY_INTRO, VERIFY_STEPS, VERIFY_STEPS_TITLE, type ClaimKind, type VerifyCase } from '@/content/ethics/verify';
import { Bot, CircleCheck, RotateCcw, ScanSearch, TriangleAlert, User } from '@/ui/icons';
import { isCaseComplete, scoreCase, type ClaimMarks } from './verify-score';

interface CaseState {
  readonly marks: ClaimMarks;
  readonly missing: number | null;
  readonly checked: boolean;
}

const EMPTY: CaseState = { marks: {}, missing: null, checked: false };

/** Phòng kiểm chứng: đọc câu trả lời soạn sẵn "do AI viết", đánh dấu từng câu đúng, sai sự thật hay nguồn bịa. */
export function VerifyRoom() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(0);
  const [states, setStates] = useState<Readonly<Record<string, CaseState>>>({});
  const item = VERIFY_CASES[current] ?? VERIFY_CASES[0]!;
  const state = states[item.id] ?? EMPTY;
  const update = (next: CaseState) => setStates((prev) => ({ ...prev, [item.id]: next }));

  return (
    <section aria-labelledby="verify-title" className="lab-card space-y-5 p-5" data-testid="verify-room">
      <div className="space-y-1">
        <h2 id="verify-title" lang="vi" className="flex items-center gap-2 font-display text-2xl font-bold">
          <ScanSearch aria-hidden="true" />
          {VERIFY_INTRO.title}
        </h2>
        <p lang="vi">{VERIFY_INTRO.lead}</p>
        <p lang="vi" className="text-sm text-muted">{VERIFY_INTRO.disclaimer}</p>
      </div>

      <div role="group" aria-label={t('ethics.verify.cases')} className="flex flex-wrap gap-2">
        {VERIFY_CASES.map((c, i) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={i === current}
            onClick={() => setCurrent(i)}
            className={`rounded border border-rule px-3 py-1 text-sm ${i === current ? 'bg-ink text-paper' : 'hover:border-ink'}`}
          >
            <span lang="vi">{c.title}</span>
            {states[c.id]?.checked && <CircleCheck className="ml-1 inline" aria-label={t('ethics.verify.done')} />}
          </button>
        ))}
      </div>

      <CaseView key={item.id} item={item} state={state} onChange={update} />

      <div className="space-y-2">
        <h3 lang="vi" className="font-semibold">{VERIFY_STEPS_TITLE}</h3>
        <ol lang="vi" className="list-decimal space-y-1 pl-5 text-sm">
          {VERIFY_STEPS.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </div>
    </section>
  );
}

interface CaseViewProps {
  readonly item: VerifyCase;
  readonly state: CaseState;
  readonly onChange: (next: CaseState) => void;
}

function CaseView({ item, state, onChange }: CaseViewProps) {
  const { t } = useTranslation();
  const isComplete = isCaseComplete(item, state.marks, state.missing);
  const score = scoreCase(item, state.marks, state.missing);

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2">
        <User aria-hidden="true" className="mt-1 shrink-0" />
        <span><span className="sr-only">{t('ethics.verify.asked')} </span><span lang="vi" className="font-medium">{item.prompt}</span></span>
      </p>
      <div className="flex items-start gap-2">
        <Bot aria-hidden="true" className="mt-1 shrink-0" />
        <ol className="flex-1 space-y-3" aria-label={t('ethics.verify.answer')}>
          {item.claims.map((claim, i) => (
            <ClaimRow
              key={i}
              n={i + 1}
              text={claim.text}
              mark={state.marks[i]}
              expected={state.checked ? claim.kind : undefined}
              note={claim.note}
              onMark={(kind) => onChange({ ...state, marks: { ...state.marks, [i]: kind } })}
            />
          ))}
        </ol>
      </div>
      {item.missing && <MissingField item={item} state={state} onChange={onChange} />}

      {state.checked ? (
        <div className="space-y-2" role="status">
          <p className="font-medium" data-testid="verify-score">{t('ethics.verify.score', { ...score })}</p>
          <p className="text-sm text-muted">{t('ethics.verify.caught', { ...score })}</p>
          <button type="button" className="btn btn-ghost text-sm" onClick={() => onChange(EMPTY)}>
            <RotateCcw />
            {t('ethics.verify.retry')}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary text-sm" disabled={!isComplete} onClick={() => onChange({ ...state, checked: true })}>
            {t('ethics.verify.check')}
          </button>
          {!isComplete && <p className="text-sm text-muted">{t('ethics.verify.markAll')}</p>}
        </div>
      )}
    </div>
  );
}

interface ClaimRowProps {
  readonly n: number;
  readonly text: string;
  readonly mark: ClaimKind | undefined;
  /** Đáp án, chỉ có sau khi bấm Kiểm tra. */
  readonly expected: ClaimKind | undefined;
  readonly note: string;
  readonly onMark: (kind: ClaimKind) => void;
}

function ClaimRow({ n, text, mark, expected, note, onMark }: ClaimRowProps) {
  const { t } = useTranslation();
  const name = useId();
  const isChecked = expected !== undefined;
  const isRight = isChecked && mark === expected;
  return (
    <li className={`rounded border p-3 ${isChecked ? (isRight ? 'border-primary' : 'border-warning') : 'border-rule'}`} data-testid={`claim-${n}`}>
      <p lang="vi">{text}</p>
      <fieldset className="mt-2" disabled={isChecked}>
        <legend className="sr-only">{t('ethics.verify.claimLegend', { n })}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {CLAIM_KINDS.map((kind) => (
            <label key={kind} className="inline-flex items-center gap-1.5">
              <input type="radio" name={name} checked={mark === kind} onChange={() => onMark(kind)} />
              {t(`ethics.verify.kinds.${kind}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {isChecked && (
        <p className="mt-2 flex items-start gap-1.5 text-sm">
          {isRight ? <CircleCheck aria-hidden="true" className="mt-0.5 shrink-0 text-primary" /> : <TriangleAlert aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />}
          <span>
            <span className="font-medium">{isRight ? t('ethics.verify.right') : t('ethics.verify.wrongMark', { kind: t(`ethics.verify.kinds.${expected}`) })}</span>{' '}
            <span lang="vi">{note}</span>
          </span>
        </p>
      )}
    </li>
  );
}

function MissingField({ item, state, onChange }: CaseViewProps) {
  const { t } = useTranslation();
  const name = useId();
  const missing = item.missing;
  if (!missing) return null;
  const isRight = state.missing === missing.answerIndex;
  return (
    <fieldset className="rounded border border-rule p-3" disabled={state.checked} data-testid="verify-missing">
      <legend lang="vi" className="px-1 font-medium">{missing.question}</legend>
      <div className="space-y-1 text-sm">
        {missing.options.map((option, k) => (
          <label key={option} className="flex items-start gap-2">
            <input type="radio" name={name} className="mt-1" checked={state.missing === k} onChange={() => onChange({ ...state, missing: k })} />
            <span lang="vi">{option}</span>
          </label>
        ))}
      </div>
      {state.checked && (
        <p className="mt-2 text-sm">
          <span className="font-medium">{isRight ? t('ethics.verify.right') : t('ethics.verify.missingWrong')}</span> <span lang="vi">{missing.note}</span>
        </p>
      )}
    </fieldset>
  );
}
