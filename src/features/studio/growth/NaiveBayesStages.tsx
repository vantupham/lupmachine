import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { countTable, sentenceScore, smoothedProb } from '@/core/train-steps/naive-bayes-steps';
import { useInterval } from '@/features/playground/controls';
import { formatReadable } from '@/features/studio/vector/format';
import { ClassMarker } from '@/ui/ClassMarker';
import { Pause, Play } from '@/ui/icons';
import type { NaiveBayesView } from './NaiveBayesGrowth';
import { SamplePicker } from './SampleFollow';

/** Số từ của câu hiện trong bảng cộng điểm. */
const SHOWN_SENTENCE_WORDS = 10;
/** Mỗi câu đọc trong bao lâu khi bấm Phát (ms). */
const PLAY_DELAY = 350;

function ClassHeaders({ classNames }: { readonly classNames: readonly string[] }) {
  return (
    <>
      {classNames.map((name, c) => (
        <th key={c} scope="col" className="px-2 py-1 text-right font-semibold">
          <ClassMarker index={c} className="mr-1" />
          {name}
        </th>
      ))}
    </>
  );
}

/** Chặng 1: đọc từng câu Huấn luyện, bảng từ × lớp đầy dần. */
export function CountStage({ trainRows, trainYs, sums, words, classNames, terms, trainLabel }: NaiveBayesView) {
  const { t } = useTranslation();
  const total = trainRows.length;
  const [upto, setUpto] = useState(total);
  const [playing, setPlaying] = useState(false);
  useInterval(
    () => {
      // dừng ngay khi đọc tới câu cuối
      if (upto + 1 >= total) setPlaying(false);
      setUpto((u) => Math.min(total, u + 1));
    },
    playing ? PLAY_DELAY : null,
  );
  const table = useMemo(() => countTable(trainRows, trainYs, classNames.length, words, upto, sums), [trainRows, trainYs, classNames.length, words, upto, sums]);
  const last = upto - 1;
  const lastRow = trainRows[last];
  const lastClass = trainYs[last] ?? -1;
  const play = () => {
    if (playing) return setPlaying(false);
    if (upto >= total) setUpto(0);
    setPlaying(true);
  };
  return (
    <div className="space-y-3" data-testid="nb-count">
      <p>{t('growth.nb.count.body')}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={play}>
          {playing ? <Pause /> : <Play />} {playing ? t('growth.nb.count.pause') : t('growth.nb.count.play')}
        </button>
        <label className="flex flex-1 flex-col text-xs text-muted">
          {t('growth.nb.count.read', { n: upto, total })}
          <input type="range" min={0} max={total} value={upto} aria-valuetext={t('growth.nb.count.read', { n: upto, total })} onChange={(e) => { setPlaying(false); setUpto(Number(e.target.value)); }} />
        </label>
      </div>
      {lastRow && (
        <p className="text-xs" data-testid="nb-count-sentence">
          {t('growth.nb.count.sentence', { label: trainLabel(last), cls: classNames[lastClass] ?? '' })}
        </p>
      )}
      <table className="text-xs" aria-label={t('growth.nb.count.tableLabel')}>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-left">{t('growth.nb.count.word')}</th>
            <ClassHeaders classNames={classNames} />
          </tr>
        </thead>
        <tbody className="font-mono">
          {words.map((j, i) => (
            <tr key={j}>
              <th scope="row" className="px-2 py-1 text-left font-sans">{terms[j]}</th>
              {table.counts[i]?.map((v, c) => {
                const fresh = c === lastClass && (lastRow?.[j] ?? 0) > 0;
                return (
                  <td key={c} className={`px-2 py-1 text-right ${fresh ? 'bg-primary/15 font-semibold' : ''}`}>{v}</td>
                );
              })}
            </tr>
          ))}
          <tr className="border-t border-rule">
            <th scope="row" className="px-2 py-1 text-left font-sans">{t('growth.nb.count.total')}</th>
            {table.totals.map((v, c) => (
              <td key={c} className="px-2 py-1 text-right" data-testid={`nb-total-${c}`}>{v}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="text-xs text-muted">{t('growth.nb.count.note', { n: terms.length, shown: words.length })}</p>
    </div>
  );
}

/** Chặng 2: (đếm + α) ÷ (tổng + α·số từ) cho một từ. */
export function SmoothStage({ model, trainRows, trainYs, sums, words, classNames, terms }: NaiveBayesView) {
  const { t, i18n } = useTranslation();
  const [chosen, setWord] = useState(words[0] ?? 0);
  // từ đã chọn không còn trong danh sách (dữ liệu đổi): về từ đầu
  const word = words.includes(chosen) ? chosen : (words[0] ?? 0);
  const table = useMemo(() => countTable(trainRows, trainYs, classNames.length, [word], trainRows.length, sums), [trainRows, trainYs, classNames.length, word, sums]);
  const fmt = (v: number, digits = 4) => formatReadable(v, i18n.language, digits);
  const alpha = model.alpha;
  return (
    <div className="space-y-3" data-testid="nb-smooth">
      <p>{t('growth.nb.smooth.body')}</p>
      <label className="flex max-w-xs flex-col text-xs text-muted">
        {t('growth.nb.smooth.pick')}
        <select value={word} onChange={(e) => setWord(Number(e.target.value))} className="mt-1 rounded border border-rule bg-surface px-2 py-1 text-sm text-ink">
          {words.map((j) => (
            <option key={j} value={j}>{terms[j]}</option>
          ))}
        </select>
      </label>
      <ul className="space-y-1 font-mono">
        {classNames.map((name, c) => {
          const p = smoothedProb(table.counts[0]?.[c] ?? 0, table.totals[c] ?? 0, alpha, terms.length);
          return (
            <li key={c} data-testid={`nb-smooth-${c}`}>
              <ClassMarker index={c} className="mr-1" />
              {t('growth.nb.smooth.formula', { cls: name, count: p.count, alpha: fmt(alpha), total: p.total, vocab: terms.length, prob: fmt(p.prob) })}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">{t('growth.nb.smooth.note', { vocab: terms.length })}</p>
    </div>
  );
}

/** Chặng 3: cộng log xác suất của từng từ trong một câu Kiểm tra cho mỗi lớp. */
export function ScoreStage({ model, testRows, testYs, classNames, terms, testLabel }: NaiveBayesView) {
  const { t, i18n } = useTranslation();
  const [pick, setPick] = useState({ testRows, index: 0 });
  const at = Math.min(pick.testRows === testRows ? pick.index : 0, testRows.length - 1);
  const row = testRows[at];
  const score = useMemo(() => (row ? sentenceScore(model, row, SHOWN_SENTENCE_WORDS) : null), [model, row]);
  if (!row || !score) return <p className="text-muted">{t('growth.nb.score.empty')}</p>;
  const fmt = (v: number) => formatReadable(v, i18n.language, 3);
  const cell = (c: number) => `px-2 py-1 text-right ${c === score.winner ? 'bg-primary/10' : ''}`;
  const hasRest = score.rest.some((v) => v !== 0);
  return (
    <div className="space-y-3" data-testid="nb-score">
      <p>{t('growth.nb.score.body')}</p>
      <SamplePicker label={t('growth.nb.score.pick')} value={at} count={testRows.length} labelOf={testLabel} onChange={(index) => setPick({ testRows, index })} deps={[testLabel]} />
      {score.words.length === 0 && <p className="text-xs text-muted">{t('growth.nb.score.noKnown')}</p>}
      <table className="text-xs" aria-label={t('growth.nb.score.tableLabel')}>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-left">{t('growth.nb.score.part')}</th>
            <ClassHeaders classNames={classNames} />
          </tr>
        </thead>
        <tbody className="font-mono">
          <tr>
            <th scope="row" className="px-2 py-1 text-left font-sans">{t('growth.nb.score.prior')}</th>
            {score.prior.map((v, c) => <td key={c} className={cell(c)}>{fmt(v)}</td>)}
          </tr>
          {score.words.map((w) => (
            <tr key={w.index}>
              <th scope="row" className="px-2 py-1 text-left font-sans">{t('growth.nb.score.word', { word: terms[w.index] ?? '', n: w.count })}</th>
              {w.parts.map((v, c) => <td key={c} className={cell(c)}>{fmt(v)}</td>)}
            </tr>
          ))}
          {hasRest && (
            <tr>
              <th scope="row" className="px-2 py-1 text-left font-sans">{t('growth.nb.score.rest')}</th>
              {score.rest.map((v, c) => <td key={c} className={cell(c)}>{fmt(v)}</td>)}
            </tr>
          )}
          <tr className="border-t border-rule font-semibold">
            <th scope="row" className="px-2 py-1 text-left font-sans">{t('growth.nb.score.total')}</th>
            {score.totals.map((v, c) => <td key={c} className={cell(c)} data-testid={`nb-score-total-${c}`}>{fmt(v)}</td>)}
          </tr>
        </tbody>
      </table>
      <p className="font-mono" data-testid="nb-result">
        {t('growth.nb.score.result', { predicted: classNames[score.winner] ?? '', actual: classNames[testYs[at] ?? 0] ?? '' })}
      </p>
      <p className="text-xs text-muted">{t('growth.nb.score.note')}</p>
    </div>
  );
}
