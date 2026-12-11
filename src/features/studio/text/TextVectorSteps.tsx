import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { textVectorSteps, type TextVectorSteps as Steps } from '@/core/represent-steps/text-steps';
import type { TextData } from '@/core/text/text-model';
import { formatReadable } from '@/features/studio/vector/format';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { VectorStepper, type VectorStage } from '@/features/studio/vector/VectorStepper';
import { VectorWalkthrough } from '@/features/studio/vector/VectorWalkthrough';

/** Số ô đầu tiên của bộ từ vựng đem ra làm ví dụ. */
const VOCAB_PREVIEW = 6;

function useFmt() {
  const { i18n } = useTranslation();
  return (v: number, digits = 2) => formatReadable(v, i18n.language, digits);
}

/** Một câu đi qua 5 chặng: tách từ → bộ từ vựng → đếm → nhân idf → chuẩn hóa độ dài. */
export function TextVectorSteps({ data }: { readonly data: TextData }) {
  const { t } = useTranslation();
  const inputId = useId();
  const [sentence, setSentence] = useState(() => data.train.texts[0] ?? '');
  const steps = useMemo(() => textVectorSteps(data, sentence), [data, sentence]);

  const stages: VectorStage[] = [
    { key: 'tokens', title: t('vectorSteps.text.tokensTitle'), body: <TokensStage steps={steps} maxN={data.maxN} /> },
    { key: 'vocab', title: t('vectorSteps.text.vocabTitle'), body: <VocabStage steps={steps} data={data} /> },
    { key: 'count', title: t('vectorSteps.text.countTitle'), body: <CountStage steps={steps} /> },
    { key: 'idf', title: t('vectorSteps.text.idfTitle'), body: <IdfStage steps={steps} /> },
    { key: 'norm', title: t('vectorSteps.text.normTitle'), body: <NormStage steps={steps} /> },
  ];
  return (
    <VectorWalkthrough lead={t('vectorSteps.text.lead')}>
      <div className="max-w-xl">
        <label htmlFor={inputId} className="text-sm font-medium">{t('vectorSteps.text.sentence')}</label>
        <textarea id={inputId} rows={2} value={sentence} onChange={(e) => setSentence(e.target.value)} className="mt-1 w-full rounded border border-rule bg-paper p-2" />
      </div>
      <VectorStepper label={t('vectorSteps.title')} stages={stages} />
    </VectorWalkthrough>
  );
}

function TokensStage({ steps, maxN }: { readonly steps: Steps; readonly maxN: number }) {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-sm">{t(maxN === 2 ? 'vectorSteps.text.tokensBody2' : 'vectorSteps.text.tokensBody1', { n: steps.tokens.length })}</p>
      <ul className="flex flex-wrap gap-1" data-testid="text-step-tokens">
        {steps.tokens.map((tok, i) => (
          <li key={i} className={`rounded border px-1.5 py-0.5 font-mono text-sm ${tok.slot === null ? 'border-dashed border-warning text-warning' : 'border-rule bg-paper'}`}>{tok.term}</li>
        ))}
      </ul>
      <p className="text-xs text-muted">{t('vectorSteps.text.tokensNote')}</p>
    </>
  );
}

function VocabStage({ steps, data }: { readonly steps: Steps; readonly data: TextData }) {
  const { t } = useTranslation();
  const seen = new Set<string>();
  const unique = steps.tokens.filter((tok) => (seen.has(tok.term) ? false : (seen.add(tok.term), true)));
  return (
    <>
      <p className="text-sm">{t('vectorSteps.text.vocabBody', { n: steps.vocabSize, docs: steps.numDocuments })}</p>
      {steps.vocabSize > 0 && <p className="font-mono text-xs text-muted" data-testid="vocab-preview">
        {data.vocab.terms.slice(0, VOCAB_PREVIEW).map((term, i) => `${t('vectorSteps.cell', { n: i + 1 })}: ${term}`).join(' · ')} · … · {t('vectorSteps.cell', { n: steps.vocabSize })}: {data.vocab.terms.at(-1)}
      </p>}
      <ul className="space-y-0.5 font-mono text-sm" data-testid="text-step-slots">
        {unique.map((tok) => (
          <li key={tok.term}>
            {tok.term} → {tok.slot === null ? <span className="text-warning">{t('vectorSteps.text.noSlot')}</span> : t('vectorSteps.cell', { n: tok.slot + 1 })}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">{t('vectorSteps.text.vocabNote')}</p>
    </>
  );
}

function CountStage({ steps }: { readonly steps: Steps }) {
  const { t } = useTranslation();
  const [flight, setFlight] = useState(0);
  const nonzero = steps.rows.length;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.text.countBody')}</p>
      <VectorCells key={flight} fly collapseZeros digits={0} label={t('vectorSteps.text.countLabel', { n: steps.vocabSize })} cells={steps.counts} />
      <p className="text-sm" data-testid="count-summary">{t('vectorSteps.text.countSummary', { total: steps.vocabSize, nonzero, zeros: steps.vocabSize - nonzero })}</p>
      <button type="button" className="btn text-sm" onClick={() => setFlight((f) => f + 1)}>{t('vectorSteps.replay')}</button>
    </>
  );
}

function IdfStage({ steps }: { readonly steps: Steps }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  if (steps.rows.length === 0) return <p className="text-sm text-muted">{t('vectorSteps.text.empty')}</p>;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.text.idfBody')}</p>
      <div className="overflow-x-auto">
        <table className="text-sm" data-testid="idf-table">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="py-1 pr-3">{t('text.represent.term')}</th>
              <th scope="col" className="py-1 pr-3">{t('vectorSteps.text.colCount')}</th>
              <th scope="col" className="py-1 pr-3">{t('vectorSteps.text.colDocs', { n: steps.numDocuments })}</th>
              <th scope="col" className="py-1 pr-3">idf</th>
              <th scope="col" className="py-1">{t('vectorSteps.text.colWeighted')}</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {steps.rows.map((r) => (
              <tr key={r.slot} className="border-t border-rule">
                <th scope="row" className="py-1 pr-3 text-left font-medium">{r.term}</th>
                <td className="py-1 pr-3">{r.count}</td>
                <td className="py-1 pr-3">{r.documents}</td>
                <td className="py-1 pr-3">{fmt(r.idf, 3)}</td>
                <td className="py-1">{r.count} × {fmt(r.idf, 3)} = {fmt(r.weighted, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">{t('vectorSteps.text.idfNote', { n: steps.numDocuments })}</p>
    </>
  );
}

function NormStage({ steps }: { readonly steps: Steps }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  // ô đang trỏ gắn với đúng câu lúc trỏ: sửa câu thì bỏ chọn, để không đọc nhầm ô của câu cũ
  const [pointed, setPointed] = useState<{ readonly steps: Steps; readonly index: number | null } | null>(null);
  const active = pointed?.steps === steps ? pointed.index : null;
  const setActive = (index: number | null) => setPointed({ steps, index });
  if (steps.rows.length === 0) return <p className="text-sm text-muted">{t('vectorSteps.text.empty')}</p>;
  const squares = steps.rows.map((r) => `${fmt(r.weighted, 2)}²`).join(' + ');
  const cell = active === null ? undefined : steps.values[active];
  const row = steps.rows.find((r) => r.slot === active);
  return (
    <>
      <p className="text-sm">{t('vectorSteps.text.normBody')}</p>
      <p className="font-mono text-sm" data-testid="norm-formula">{t('vectorSteps.text.normFormula', { squares, norm: fmt(steps.norm, 3) })}</p>
      <VectorCells fly collapseZeros digits={3} label={t('vectorSteps.text.vectorLabel', { n: steps.vocabSize })} cells={steps.values} activeIndex={active} onActive={setActive} />
      <p className="min-h-5 text-sm" aria-live="polite" data-testid="text-cell-source">
        {cell && row
          ? t('vectorSteps.text.cellFrom', { n: row.slot + 1, term: row.term, weighted: fmt(row.weighted, 3), norm: fmt(steps.norm, 3), value: fmt(row.value, 3) })
          : t('vectorSteps.hoverHint')}
      </p>
      <p className="text-xs text-muted">{t('vectorSteps.text.normNote')}</p>
    </>
  );
}
