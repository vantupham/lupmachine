import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MODEL_INPUT_SIZE } from '@/core/image/preprocess';
import { channelPlane, strongestChannels, type ActivationTensor } from '@/core/ml/feature-maps';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import { channelMean, denseSteps, globalAveragePool, type NetworkStageInfo } from '@/core/train-steps/image-network';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { SelectField } from '@/features/playground/controls';
import { formatReadable } from '@/features/studio/vector/format';
import { useObjectUrl } from '../useObjectUrl';
import { ChannelCanvas } from './FeatureMapViewer';
import { ClassBars } from './step-visuals';
import type { LayersState } from './useLayerActivations';
import { VectorStrip } from './VectorStrip';

/** Số kênh sáng nhất vẽ ra ở mỗi tầng. */
const SHOWN_CHANNELS = 7;
/** Số tích W·x lớn nhất viết ra ở tầng Dense. */
const SHOWN_TERMS = 4;
/** Khoảng trễ giữa hai ô khi các kênh bay vào (ms). */
const FLY_STAGGER_MS = 80;

/** Dữ liệu thật của dự án để vẽ ảnh đi qua mạng; không có thì sơ đồ chỉ hiện cấu trúc. */
export interface NetworkJourneyData {
  readonly sample: SampleRecord | undefined;
  readonly samples: readonly SampleRecord[];
  readonly classes: readonly ClassRecord[];
  readonly features: ReadonlyMap<string, Float32Array>;
  /** Trọng số tầng Dense ở epoch đang xem; null khi chưa huấn luyện. */
  readonly params: SoftmaxParams | null;
  readonly epoch: number | null;
  readonly onSelect: (sample: SampleRecord) => void;
}

function useFmt() {
  const { i18n } = useTranslation();
  return (v: number, digits = 2) => formatReadable(v, i18n.language, digits);
}

/** Chọn ảnh đi qua mạng (cùng ảnh đang chọn ở Bước 3). */
export function SamplePicker({ data }: { readonly data: NetworkJourneyData }) {
  const { t } = useTranslation();
  const options = useMemo(() => {
    const seen = new Map<string, number>();
    return data.samples.map((s) => {
      const n = (seen.get(s.classId) ?? 0) + 1;
      seen.set(s.classId, n);
      return { value: s.id, label: `${data.classes.find((c) => c.id === s.classId)?.name ?? '?'} #${n}` };
    });
  }, [data.samples, data.classes]);
  if (!data.sample) return null;
  return (
    <div className="w-56">
      <SelectField
        label={t('trainSteps.network.samplePick')}
        value={data.sample.id}
        options={options}
        onChange={(id) => {
          const s = data.samples.find((q) => q.id === id);
          if (s) data.onSelect(s);
        }}
      />
    </div>
  );
}

export function InputStage({ sample }: { readonly sample: SampleRecord | undefined }) {
  const { t, i18n } = useTranslation();
  const total = (MODEL_INPUT_SIZE * MODEL_INPUT_SIZE * 3).toLocaleString(i18n.language);
  return (
    <>
      <p className="text-sm">{t('trainSteps.network.inputBody')}</p>
      {sample ? <SampleImage sample={sample} size={160} /> : <p className="text-sm text-muted">{t('trainSteps.network.noSample')}</p>}
      <p className="font-mono text-sm" data-testid="journey-input-count">{t('trainSteps.network.inputCount', { n: total })}</p>
    </>
  );
}

function SampleImage({ sample, size }: { readonly sample: SampleRecord; readonly size: number }) {
  const url = useObjectUrl(sample.image);
  return <img src={url} alt="" width={size} height={size} className="rounded-sm border border-rule object-cover" style={{ width: size, height: size }} />;
}

/** Vùng chờ chung cho các chặng cần bên trong mạng. */
function LayersGate({ state, hasSample, children }: { readonly state: LayersState; readonly hasSample: boolean; readonly children: (layers: readonly ActivationTensor[]) => ReactNode }) {
  const { t } = useTranslation();
  if (!hasSample) return <p className="text-sm text-muted">{t('trainSteps.network.noSample')}</p>;
  if (state.status === 'error') return <p role="alert" className="text-sm text-danger">{t('trainSteps.network.error', { message: state.message })}</p>;
  if (state.status !== 'ready') return <p role="status" className="text-sm">{t('trainSteps.network.loading')}</p>;
  return <>{children(state.layers)}</>;
}

interface LayerStageProps {
  readonly info: NetworkStageInfo;
  readonly state: LayersState;
  readonly sample: SampleRecord | undefined;
  /** Chi tiết khối đang chọn trong nhóm (các loại tầng, số tham số). */
  readonly blockDetail: ReactNode;
}

export function LayerStage({ info, state, sample, blockDetail }: LayerStageProps) {
  const { t } = useTranslation();
  return (
    <>
      <LayersGate state={state} hasSample={sample !== undefined}>
        {(layers) => {
          const tensor = layers.find((l) => l.layer === info.layer);
          return tensor && sample ? <ChannelTiles tensor={tensor} sample={sample} depth={info.depth} /> : null;
        }}
      </LayersGate>
      <p className="text-xs text-muted">{t('trainSteps.network.shrinkNote')}</p>
      {blockDetail}
    </>
  );
}

function ChannelTiles({ tensor, sample, depth }: { readonly tensor: ActivationTensor; readonly sample: SampleRecord; readonly depth: NetworkStageInfo['depth'] }) {
  const { t, i18n } = useTranslation();
  const planes = useMemo(() => strongestChannels(tensor, SHOWN_CHANNELS).map((c) => ({ c, plane: channelPlane(tensor, c) })), [tensor]);
  const fmt = (n: number) => n.toLocaleString(i18n.language);
  return (
    <div className="space-y-2">
      <p className="text-sm" data-testid="journey-layer-shape">
        {t('trainSteps.network.layerShape', { layer: tensor.layer, h: tensor.height, w: tensor.width, c: fmt(tensor.channels), shown: planes.length })}
      </p>
      <p className="text-sm">{t(`trainSteps.network.depth.${depth}`)}</p>
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8" aria-label={t('trainSteps.network.tilesLabel', { layer: tensor.layer })}>
        <li className="text-center text-[10px]">
          <SampleImage sample={sample} size={72} />
          <span>{t('trainSteps.network.original')}</span>
        </li>
        {planes.map(({ c, plane }, i) => (
          <li key={c} className="vector-fly text-center text-[10px]" style={{ animationDelay: `${i * FLY_STAGGER_MS}ms` }} data-testid="journey-channel">
            <ChannelCanvas plane={plane} width={tensor.width} height={tensor.height} label={t('trainSteps.network.channel', { k: c + 1 })} />
            <span className="font-mono">{t('trainSteps.network.channel', { k: c + 1 })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PoolStage({ state, sample, layer }: { readonly state: LayersState; readonly sample: SampleRecord | undefined; readonly layer: string }) {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-sm">{t('trainSteps.network.poolBody')}</p>
      <LayersGate state={state} hasSample={sample !== undefined}>
        {(layers) => {
          const tensor = layers.find((l) => l.layer === layer);
          return tensor ? <PoolView key={sample?.id} tensor={tensor} /> : null;
        }}
      </LayersGate>
    </>
  );
}

function PoolView({ tensor }: { readonly tensor: ActivationTensor }) {
  const { t, i18n } = useTranslation();
  const fmt = useFmt();
  const pooled = useMemo(() => globalAveragePool(tensor), [tensor]);
  const [channel, setChannel] = useState(() => strongestChannels(tensor, 1)[0] ?? 0);
  const mean = channelMean(tensor, channel);
  const cells = tensor.height * tensor.width;
  const max = Math.max(1e-12, ...mean.values);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-4">
        <ol
          className="grid gap-0.5 font-mono text-[10px]"
          style={{ gridTemplateColumns: `repeat(${tensor.width}, minmax(2.25rem, auto))` }}
          aria-label={t('trainSteps.network.poolGridLabel', { cells, k: channel + 1 })}
          data-testid="journey-pool-grid"
        >
          {Array.from(mean.values, (v, i) => (
            <li key={i} className="vector-fly rounded-sm px-1 py-0.5 text-center" style={{ backgroundColor: `color-mix(in oklab, var(--color-primary) ${Math.round((v / max) * 70)}%, transparent)`, animationDelay: `${i * 12}ms` }}>
              {fmt(v, 2)}
            </li>
          ))}
        </ol>
        <div className="space-y-1 text-sm">
          <p className="font-mono" data-testid="journey-pool-sum">
            {t('trainSteps.network.poolSum', { k: channel + 1, cells, sum: fmt(mean.sum, 2), mean: fmt(mean.mean, 3) })}
          </p>
          <p className="font-mono">{t('trainSteps.network.poolCell', { n: (channel + 1).toLocaleString(i18n.language) })}</p>
        </div>
      </div>
      <VectorStrip vector={pooled} start={channel} windowSize={1} onPick={setChannel} label={t('trainSteps.network.poolStrip', { n: pooled.length.toLocaleString(i18n.language) })} />
      <p className="text-xs text-muted">{t('trainSteps.network.poolHint')}</p>
    </div>
  );
}

interface DenseStageProps {
  readonly data: NetworkJourneyData | undefined;
  readonly classNames: readonly string[];
  readonly params: SoftmaxParams;
  readonly isInitial: boolean;
  /** Công thức và số trọng số của tầng Dense. */
  readonly detail: ReactNode;
}

export function DenseStage({ data, classNames, params, isInitial, detail }: DenseStageProps) {
  const { t } = useTranslation();
  const sample = data?.sample;
  const vector = sample ? data.features.get(sample.id) : undefined;
  const trueClass = sample ? data.classes.findIndex((c) => c.id === sample.classId) : -1;
  return (
    <>
      <p className="text-sm">{t('trainSteps.network.denseBody')}</p>
      {!sample && <p className="text-sm text-muted">{t('trainSteps.network.noSample')}</p>}
      {sample && (!vector || vector.length !== params.dim) && <p className="text-sm text-warning">{t('trainSteps.network.needFeatures')}</p>}
      {sample && vector && vector.length === params.dim && classNames.length > 0 && (
        <DenseView key={`${sample.id}:${params.numClasses}`} vector={vector} params={params} classNames={classNames} initialClass={Math.max(0, trueClass)} trueClass={trueClass} />
      )}
      <p className="text-xs text-muted" data-testid="journey-epoch-note">
        {isInitial ? t('trainSteps.network.untrainedNote') : t('trainSteps.network.epochNote', { epoch: data?.epoch ?? 0 })}
      </p>
      {detail}
    </>
  );
}

interface DenseViewProps {
  readonly vector: Float32Array;
  readonly params: SoftmaxParams;
  readonly classNames: readonly string[];
  readonly initialClass: number;
  readonly trueClass: number;
}

function DenseView({ vector, params, classNames, initialClass, trueClass }: DenseViewProps) {
  const { t, i18n } = useTranslation();
  const fmt = useFmt();
  const [chosen, setCls] = useState(initialClass);
  // số lớp có thể giảm khi đang xem: luôn kẹp lại trước khi tính
  const cls = Math.max(0, Math.min(chosen, params.numClasses - 1));
  const steps = denseSteps(params, vector, cls, SHOWN_TERMS);
  return (
    <div className="space-y-2">
      <fieldset className="flex flex-wrap gap-1 text-sm">
        <legend className="mb-1 text-xs text-muted">{t('trainSteps.network.classPick')}</legend>
        {classNames.slice(0, params.numClasses).map((name, k) => (
          <button key={k} type="button" aria-pressed={k === cls} onClick={() => setCls(k)} className={`rounded border px-2 py-0.5 ${k === cls ? 'border-primary bg-primary text-paper' : 'border-rule'}`}>
            {name}
          </button>
        ))}
      </fieldset>
      <ul className="space-y-0.5 font-mono text-sm" data-testid="journey-dense-terms">
        {steps.terms.map((term, i) => (
          <li key={term.index} className="vector-fly" style={{ animationDelay: `${i * FLY_STAGGER_MS}ms` }}>
            {t('trainSteps.network.denseTerm', { k: cls + 1, j: term.index + 1, w: fmt(term.weight, 3), x: fmt(term.x, 3), p: fmt(term.product, 3) })}
          </li>
        ))}
      </ul>
      <p className="font-mono text-sm" data-testid="journey-dense-logit">
        {t('trainSteps.network.denseSum', { n: params.dim.toLocaleString(i18n.language), b: fmt(steps.bias, 3), cls: classNames[cls] ?? '', logit: fmt(steps.logits[cls]!, 3) })}
      </p>
      <p className="text-sm font-medium">{t('trainSteps.network.probaTitle')}</p>
      <ClassBars classNames={classNames} values={steps.proba} signed={false} highlight={trueClass} testId="journey-proba" />
    </div>
  );
}
