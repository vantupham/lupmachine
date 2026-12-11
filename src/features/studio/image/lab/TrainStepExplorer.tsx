import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { LabeledVectors, TrainOptions } from '@/core/ml/softmax-regression';
import { batchesPerEpoch, explainSample, replayBatch, topContributions, type ReplayedBatch, type SampleStep } from '@/core/ml/train-step';
import { lineOf } from '@/core/trace/program';
import { SOFTMAX_PROGRAM } from '@/core/trace/softmax-trace';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { ExactBadge } from '@/ui/ExactBadge';
import { ArrowLeft, ArrowRight, Pause, Play } from '@/ui/icons';
import { maxAbs, rankOrder } from '@/core/ml/weight-stats';
import { usePlayback } from '@/ui/usePlayback';
import { useModeStore } from '@/ui/mode-store';
import { useObjectUrl } from '../useObjectUrl';
import { ClassBars } from './step-visuals';
import { ProbaShift, STAGES, StepFlow, type Stage } from './StepFlow';
import { WeightProfile } from './WeightProfile';
import { VectorStrip } from './VectorStrip';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { formatReadable } from '@/features/studio/vector/format';
import { topWeightChanges } from '@/core/train-steps/epoch-prediction';

/** Tự chạy: mỗi chặng dừng chừng này (ms). */
const AUTOPLAY_STEP_MS = 2200;
/** Số tích W·x lớn nhất (chặng 2) và số trọng số đổi nhiều nhất (chặng 6) viết ra thành ô. */
const SHOWN_CELLS = 6;
/** Dòng tương ứng trong softmax_train.py (khung "Mã Python" ngay bên dưới). */
const PYTHON_ANCHOR: Record<Stage, string> = {
  input: 'X, y = X_train[batch]',
  logits: 'logits = X @ W.T',
  proba: 'loss = -np.log(',
  error: 'error = p - one_hot(',
  gradient: 'grad_W = error.T',
  update: 'W = adam_W.step(',
};

export interface TrainStepExplorerProps {
  readonly train: LabeledVectors;
  readonly test: LabeledVectors | null;
  readonly options: TrainOptions;
  /** Ảnh Huấn luyện, cùng thứ tự với `train`. */
  readonly samples: readonly SampleRecord[];
  readonly classes: readonly ClassRecord[];
  /** Epoch lớn nhất đã chạy xong. */
  readonly lastEpoch: number;
}

/** Bước 4: xem một bước học của một ảnh trong một lô, qua 6 chặng, với số thật của lần huấn luyện vừa rồi. */
export function TrainStepExplorer(props: TrainStepExplorerProps) {
  const { t } = useTranslation();
  const { train, test, options, lastEpoch } = props;
  const [epoch, setEpoch] = useState(1);
  const [batch, setBatch] = useState(0);
  const [position, setPosition] = useState(0);
  const [stage, setStage] = useState(0);
  const perEpoch = batchesPerEpoch(train.xs.length, options.batchSize);
  const atEpoch = Math.min(epoch, lastEpoch);
  const atBatch = Math.min(batch, perEpoch - 1);
  const replay = useMemo(() => replayBatch(train, test, options, { epoch: atEpoch, batch: atBatch }), [train, test, options, atEpoch, atBatch]);
  const pos = Math.min(position, replay.indices.length - 1);
  const step = useMemo(() => explainSample(train, replay, pos), [train, replay, pos]);
  const autoplay = usePlayback({ value: stage, max: STAGES.length - 1, onChange: setStage, stepMs: AUTOPLAY_STEP_MS });
  const sample = props.samples[replay.indices[pos]!]!;

  return (
    <section aria-labelledby="train-step-title" className="space-y-3 rounded border border-rule p-3" data-testid="train-step">
      <h3 id="train-step-title" className="flex flex-wrap items-center gap-2 font-semibold">
        {t('project.trainStep.title')}
        <ExactBadge label={t('playground.exact')} hint={t('project.trainStep.exactHint')} />
      </h3>
      <p className="text-sm text-muted">{t('project.trainStep.lead')}</p>
      <div className="flex flex-wrap items-end gap-4 text-sm">
        <label className="flex flex-col text-xs text-muted">
          {t('project.trainStep.epoch', { max: lastEpoch })}
          <input type="number" min={1} max={lastEpoch} value={atEpoch} onChange={(e) => setEpoch(Math.max(1, Math.min(lastEpoch, Number(e.target.value) || 1)))} className="w-20 rounded border border-rule bg-paper px-2 py-1 font-mono text-ink" />
        </label>
        <label className="flex flex-col text-xs text-muted">
          {t('project.trainStep.batch', { max: perEpoch })}
          <select value={atBatch} onChange={(e) => setBatch(Number(e.target.value))} className="rounded border border-rule bg-surface px-2 py-1 text-ink">
            {Array.from({ length: perEpoch }, (_, b) => <option key={b} value={b}>{b + 1}</option>)}
          </select>
        </label>
      </div>
      <BatchPicker replay={replay} samples={props.samples} position={pos} onPick={setPosition} />
      <StepFlow stage={stage} onPick={setStage} step={step} sample={sample} />
      <StageView stage={STAGES[stage]!} step={step} replay={replay} classes={props.classes} options={options} sample={sample} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={autoplay.toggle} aria-pressed={autoplay.isPlaying}>
          {autoplay.isPlaying ? <Pause /> : <Play />} {t(autoplay.isPlaying ? 'project.trainStep.autoplayStop' : 'project.trainStep.autoplay')}
        </button>
        <button type="button" className="btn btn-ghost" disabled={stage === 0} onClick={() => setStage(stage - 1)}><ArrowLeft /> {t('project.trainStep.prev')}</button>
        <button type="button" className="btn btn-primary" disabled={stage === STAGES.length - 1} onClick={() => setStage(stage + 1)}>{t('project.trainStep.next')} <ArrowRight /></button>
      </div>
    </section>
  );
}

function BatchThumb({ sample, isSelected, onPick, label }: { readonly sample: SampleRecord; readonly isSelected: boolean; readonly onPick: () => void; readonly label: string }) {
  const url = useObjectUrl(sample.image);
  return (
    <li>
      <button type="button" aria-pressed={isSelected} aria-label={label} onClick={onPick} className={`block rounded-sm border-2 ${isSelected ? 'border-primary' : 'border-transparent'}`}>
        <img src={url} alt="" width={40} height={40} className="h-10 w-10 rounded-sm object-cover" />
      </button>
    </li>
  );
}

function BatchPicker({ replay, samples, position, onPick }: { readonly replay: ReplayedBatch; readonly samples: readonly SampleRecord[]; readonly position: number; readonly onPick: (p: number) => void }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{t('project.trainStep.batchImages', { count: replay.indices.length })}</p>
      <ul className="flex flex-wrap gap-1">
        {replay.indices.map((index, p) => (
          <BatchThumb key={index} sample={samples[index]!} isSelected={p === position} onPick={() => onPick(p)} label={t('project.trainStep.pick', { n: p + 1 })} />
        ))}
      </ul>
    </div>
  );
}

interface StageViewProps {
  readonly stage: Stage;
  readonly step: SampleStep;
  readonly replay: ReplayedBatch;
  readonly classes: readonly ClassRecord[];
  readonly options: TrainOptions;
  readonly sample: SampleRecord;
}

function StageView({ stage, step, replay, classes, options, sample }: StageViewProps) {
  const { t, i18n } = useTranslation();
  const mode = useModeStore((s) => s.mode);
  const names = classes.map((c) => c.name);
  const fmt = (v: number, d = 3) => v.toLocaleString(i18n.language, { minimumFractionDigits: d, maximumFractionDigits: d });
  const trueName = names[step.label] ?? '';
  const line = lineOf(SOFTMAX_PROGRAM, PYTHON_ANCHOR[stage]);
  const body: Record<Stage, ReactNode> = {
    input: (
      <>
        <p>{t('project.trainStep.inputText', { cls: trueName })}</p>
        <InputVector key={sample.id} sample={sample} vector={step.x} />
      </>
    ),
    logits: (
      <>
        <p>{t('project.trainStep.logitsText')}</p>
        <ClassBars classNames={names} values={step.logits} signed highlight={step.label} testId="step-logits" />
        <TopProducts step={step} replay={replay} cls={trueName} />
        {mode === 'expert' && (
          <p className="font-mono text-xs">
            {t('project.trainStep.topTerms', { cls: trueName })}{' '}
            {topContributions(replay.before, step.x, step.label).map((c) => `W[${step.label}, ${c.index}]·x[${c.index}] = ${fmt(c.value)}`).join(' · ')}
          </p>
        )}
      </>
    ),
    proba: (
      <>
        <p>{t('project.trainStep.probaText', { cls: trueName, p: fmt(step.proba[step.label]! * 100, 1), loss: fmt(step.loss) })}</p>
        <ClassBars classNames={names} values={step.proba} signed={false} highlight={step.label} testId="step-proba" />
      </>
    ),
    error: (
      <>
        <p>{t('project.trainStep.errorText', { cls: trueName })}</p>
        <ClassBars classNames={names} values={step.error} signed highlight={step.label} testId="step-error" />
      </>
    ),
    gradient: (
      <>
        <p>{t('project.trainStep.gradientText', { count: replay.indices.length, cls: trueName })}</p>
        <WeightProfile values={step.gradRow} order={rankOrder(step.gradRow)} scale={maxAbs(step.gradRow)} label={t('project.trainStep.gradientLabel', { cls: trueName })} testId="step-gradient" />
        <p className="text-xs text-muted">{t('project.trainStep.colorNote')}</p>
      </>
    ),
    update: (
      <>
        <p>{t('project.trainStep.updateText', { cls: trueName, lr: options.learningRate.toLocaleString(i18n.language, { maximumSignificantDigits: 6 }) })}</p>
        <WeightProfile values={step.deltaRow} order={rankOrder(step.deltaRow)} scale={maxAbs(step.deltaRow)} label={t('project.trainStep.deltaLabel', { cls: trueName })} testId="step-delta" />
        <WeightChanges step={step} replay={replay} cls={trueName} />
        <p className="text-xs text-muted">{t('project.trainStep.adamNote')}</p>
        <p className="text-xs text-muted">{t('project.trainStep.shiftNote')}</p>
        <ProbaShift classNames={names} before={step.proba} after={step.probaAfter} highlight={step.label} />
        <p data-testid="step-before-after">
          {t('project.trainStep.beforeAfter', {
            before: fmt(step.proba[step.label]! * 100, 1),
            after: fmt(step.probaAfter[step.label]! * 100, 1),
            lossBefore: fmt(step.loss),
            lossAfter: fmt(step.lossAfter),
          })}
        </p>
        <p className="text-xs text-muted">{t('project.trainStep.batchNote')}</p>
      </>
    ),
  };
  return (
    <div className="space-y-2 text-sm" data-testid="step-view" aria-live="polite">
      {body[stage]}
      <p className="font-mono text-xs text-muted">
        {t('project.trainStep.pythonLine', { n: line + 1 })} <code>{SOFTMAX_PROGRAM.lines[line]!.trim()}</code>
      </p>
    </div>
  );
}

/** Chặng 1: ảnh và lưới 1.280 số của nó (như Bước 3); bấm vào lưới để đọc một ô. */
function InputVector({ sample, vector }: { readonly sample: SampleRecord; readonly vector: Float32Array }) {
  const { t, i18n } = useTranslation();
  const url = useObjectUrl(sample.image);
  const [picked, setPicked] = useState(() => rankOrder(vector)[0] ?? 0);
  const zeros = vector.reduce((n, v) => (v === 0 ? n + 1 : n), 0);
  return (
    <div className="grid items-start gap-3 sm:grid-cols-[auto_1fr]">
      <img src={url} alt="" width={96} height={96} className="h-24 w-24 rounded-sm border border-rule object-cover" />
      <div className="space-y-1">
        <VectorStrip vector={vector} start={picked} windowSize={1} onPick={setPicked} label={t('project.trainStep.vector')} />
        <p className="font-mono text-xs" data-testid="step-input-cell">
          {t('project.trainStep.inputCell', { n: (picked + 1).toLocaleString(i18n.language), value: formatReadable(vector[picked] ?? 0, i18n.language, 3) })}
        </p>
        <p className="text-xs text-muted">{t('project.trainStep.inputStrip', { zeros: zeros.toLocaleString(i18n.language) })}</p>
      </div>
    </div>
  );
}

/** Chặng 2: các tích W·x lớn nhất của lớp đúng bay vào hàng (số thật của lô đang xem). */
function TopProducts({ step, replay, cls }: { readonly step: SampleStep; readonly replay: ReplayedBatch; readonly cls: string }) {
  const { t } = useTranslation();
  const top = topContributions(replay.before, step.x, step.label, SHOWN_CELLS);
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted">{t('project.trainStep.productsLabel', { cls })}</p>
      <VectorCells
        fly
        digits={3}
        label={t('project.trainStep.productsLabel', { cls })}
        cells={top.map((c) => ({ value: c.value, label: t('project.trainStep.productTag') }))}
        caption={(n) => t('project.trainStep.productCell', { n: (top[n - 1]?.index ?? 0) + 1 })}
      />
    </div>
  );
}

/** Chặng 6: vài trọng số của lớp đúng đổi nhiều nhất, hàng trước và hàng sau bước cập nhật. */
function WeightChanges({ step, replay, cls }: { readonly step: SampleStep; readonly replay: ReplayedBatch; readonly cls: string }) {
  const { t } = useTranslation();
  const changes = topWeightChanges(replay.before, step.deltaRow, step.label, SHOWN_CELLS);
  const caption = (n: number) => t('project.trainStep.weightCell', { k: step.label + 1, n: (changes[n - 1]?.index ?? 0) + 1 });
  return (
    <div className="space-y-2" data-testid="step-weight-changes">
      <p className="text-xs text-muted">{t('project.trainStep.changesLabel', { n: changes.length, cls })}</p>
      <p className="text-xs font-medium">{t('project.trainStep.weightsBefore')}</p>
      <VectorCells digits={4} label={t('project.trainStep.weightsBefore')} cells={changes.map((c) => ({ value: c.before }))} caption={caption} />
      <p className="text-xs font-medium">{t('project.trainStep.weightsAfter')}</p>
      <VectorCells fly digits={4} label={t('project.trainStep.weightsAfter')} cells={changes.map((c) => ({ value: c.after }))} caption={caption} />
    </div>
  );
}
