import { memo, useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MODEL_INPUT_SIZE, normalizePixelValue, readPixel, type RgbaImage } from '@/core/image/preprocess';
import { cosineSteps, funnelCount, MOBILENET_FUNNEL, vectorWindow } from '@/core/represent-steps/image-steps';
import { PixelCanvas } from '@/features/inspector/pixel/PixelInspector';
import { PixelGrid } from '@/features/inspector/pixel/PixelGrid';
import { SelectField } from '@/features/playground/controls';
import { formatReadable } from '@/features/studio/vector/format';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { VectorStepper, type VectorStage } from '@/features/studio/vector/VectorStepper';
import { VectorWalkthrough } from '@/features/studio/vector/VectorWalkthrough';
import type { ClassRecord, SampleRecord, StoredImage } from '@/storage/db';
import { useObjectUrl } from '../useObjectUrl';

/** Số ô trong một cửa sổ phóng to của vector 1.280 ô (một phần tư hàng của lưới 64 cột). */
const WINDOW = 16;
const STRIP_COLUMNS = 64;
const STRIP_CELL = 6;
/** Số tích a × b đầu tiên viết ra trước khi cộng gộp. */
const SHOWN_TERMS = 4;
const PIXEL_VIEW = 224;

type Decode = (image: StoredImage) => Promise<RgbaImage>;

interface ImageVectorStepsProps {
  readonly classes: readonly ClassRecord[];
  readonly samples: readonly SampleRecord[];
  readonly features: ReadonlyMap<string, Float32Array>;
  readonly selected: SampleRecord | null;
  readonly onSelect: (sample: SampleRecord) => void;
  readonly decode: Decode;
}

function useFmt() {
  const { i18n } = useTranslation();
  return (v: number, digits = 2) => formatReadable(v, i18n.language, digits);
}

/** Một ảnh đi qua 4 chặng: điểm ảnh → các tầng MobileNetV2 → 1.280 ô → so từng ô với ảnh giống nhất. */
export function ImageVectorSteps({ classes, samples, features, selected, onSelect, decode }: ImageVectorStepsProps) {
  const { t } = useTranslation();
  const withFeatures = useMemo(() => samples.filter((s) => features.has(s.id)), [samples, features]);
  const nameOf = (id: string) => classes.find((c) => c.id === id)?.name ?? '?';
  const sample = selected && features.has(selected.id) ? selected : withFeatures[0];
  // Giữ ảnh đã giải mã, điểm đang chọn và ảnh gần nhất ở đây: VectorStepper chỉ gắn chặng hiện tại nên chặng con mất state khi chuyển chặng.
  const decoded = useDecoded(sample?.image ?? null, decode);
  const [picked, setPicked] = useState<{ readonly id: string; readonly pos: { x: number; y: number } } | null>(null);
  const pos = picked && picked.id === sample?.id ? picked.pos : CENTER;
  const sampleId = sample?.id;
  const setPos = useCallback((next: { x: number; y: number }) => {
    if (sampleId) setPicked({ id: sampleId, pos: next });
  }, [sampleId]);
  const best = useMemo(() => (sample ? nearestTrain(sample, withFeatures, features) : null), [sample, withFeatures, features]);
  const options = useMemo(() => {
    const seen = new Map<string, number>();
    return withFeatures.map((s) => {
      const n = (seen.get(s.classId) ?? 0) + 1;
      seen.set(s.classId, n);
      return { value: s.id, label: `${classes.find((c) => c.id === s.classId)?.name ?? '?'} #${n}` };
    });
  }, [withFeatures, classes]);
  if (!sample) {
    return (
      <VectorWalkthrough lead={t('vectorSteps.image.lead')}>
        <p className="text-sm text-muted">{t('vectorSteps.image.needFeatures')}</p>
      </VectorWalkthrough>
    );
  }
  const vector = features.get(sample.id)!;

  const stages: VectorStage[] = [
    { key: 'pixels', title: t('vectorSteps.image.pixelsTitle'), body: <PixelStage state={decoded} pos={pos} onPos={setPos} /> },
    { key: 'funnel', title: t('vectorSteps.image.funnelTitle'), body: <FunnelStage /> },
    { key: 'vector', title: t('vectorSteps.image.vectorTitle'), body: <VectorStage key={sample.id} vector={vector} /> },
    { key: 'compare', title: t('vectorSteps.image.compareTitle'), body: <CompareStage sample={sample} vector={vector} best={best} nameOf={nameOf} /> },
  ];
  return (
    <VectorWalkthrough lead={t('vectorSteps.image.lead')}>
      <div className="w-56">
        <SelectField label={t('vectorSteps.image.samplePick')} value={sample.id} options={options} onChange={(id) => { const s = withFeatures.find((q) => q.id === id); if (s) onSelect(s); }} />
      </div>
      <VectorStepper label={t('vectorSteps.title')} stages={stages} />
    </VectorWalkthrough>
  );
}

type DecodeState = { readonly status: 'loading' } | { readonly status: 'ready'; readonly image: RgbaImage } | { readonly status: 'error' };

const CENTER = { x: MODEL_INPUT_SIZE / 2, y: MODEL_INPUT_SIZE / 2 };

function useDecoded(image: StoredImage | null, decode: Decode): DecodeState {
  const [state, setState] = useState<{ readonly image: StoredImage | null; readonly value: DecodeState }>({ image, value: { status: 'loading' } });
  useEffect(() => {
    if (!image) return undefined;
    let isActive = true;
    decode(image).then(
      (decoded) => isActive && setState({ image, value: { status: 'ready', image: decoded } }),
      () => isActive && setState({ image, value: { status: 'error' } }),
    );
    return () => {
      isActive = false;
    };
  }, [image, decode]);
  return state.image === image ? state.value : { status: 'loading' };
}

interface PixelStageProps {
  readonly state: DecodeState;
  readonly pos: { readonly x: number; readonly y: number };
  readonly onPos: (pos: { x: number; y: number }) => void;
}

function PixelStage({ state, pos, onPos }: PixelStageProps) {
  const { t, i18n } = useTranslation();
  const total = (MODEL_INPUT_SIZE * MODEL_INPUT_SIZE * 3).toLocaleString(i18n.language);
  return (
    <>
      <p className="text-sm">{t('vectorSteps.image.pixelsBody')}</p>
      {state.status === 'loading' && <p role="status" className="text-sm">{t('project.inspector.loading')}</p>}
      {state.status === 'error' && <p role="alert" className="text-sm text-danger">{t('project.inspector.error')}</p>}
      {state.status === 'ready' && (
        <div className="grid items-start gap-4 md:grid-cols-[auto_1fr]">
          <PixelCanvas image={state.image} pos={pos} onSelect={onPos} label={t('project.inspector.imageLabel')} size={PIXEL_VIEW} />
          <div className="max-w-xs space-y-2">
            <PixelValues image={state.image} x={pos.x} y={pos.y} />
            <PixelGrid image={state.image} x={pos.x} y={pos.y} />
          </div>
        </div>
      )}
      <p className="font-mono text-sm" data-testid="pixel-total">224 × 224 × 3 = {total}</p>
      <p className="text-xs text-muted">{t('vectorSteps.image.pixelsNote')}</p>
    </>
  );
}

function PixelValues({ image, x, y }: { readonly image: RgbaImage; readonly x: number; readonly y: number }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const p = readPixel(image, x, y);
  return (
    <div className="space-y-1 text-sm">
      <p className="font-medium">{t('project.inspector.pixel', { x, y })}</p>
      <p className="font-mono" data-testid="pixel-rgb">R = {p.r}, G = {p.g}, B = {p.b}</p>
      <p className="font-mono text-xs" data-testid="pixel-normalized">
        {t('vectorSteps.image.normalized', { r: fmt(normalizePixelValue(p.r), 3), g: fmt(normalizePixelValue(p.g), 3), b: fmt(normalizePixelValue(p.b), 3) })}
      </p>
    </div>
  );
}

function FunnelStage() {
  const { t, i18n } = useTranslation();
  const counts = MOBILENET_FUNNEL.map(funnelCount);
  const maxLog = Math.log10(Math.max(...counts));
  return (
    <>
      <p className="text-sm">{t('vectorSteps.image.funnelBody')}</p>
      <ol className="space-y-1" data-testid="funnel">
        {MOBILENET_FUNNEL.map((s, i) => {
          const count = counts[i] as number;
          const last = i === MOBILENET_FUNNEL.length - 1;
          return (
            <li key={i} className="grid grid-cols-[11rem_1fr] items-center gap-2 font-mono text-xs">
              <span>{last ? t('vectorSteps.image.funnelLast', { c: s.channels.toLocaleString(i18n.language) }) : `${s.height} × ${s.width} × ${s.channels.toLocaleString(i18n.language)}`}</span>
              <span className="flex items-center gap-2">
                <span className={`h-3 rounded-sm ${last ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${Math.max(2, (Math.log10(count) / maxLog) * 100)}%` }} />
                <span className="shrink-0">{t('vectorSteps.image.numbers', { n: count.toLocaleString(i18n.language) })}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted">{t('vectorSteps.image.funnelNote')}</p>
    </>
  );
}

function VectorStage({ vector }: { readonly vector: Float32Array }) {
  const { t, i18n } = useTranslation();
  const fmt = useFmt();
  const [focus, setFocus] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const win = vectorWindow(vector, focus, WINDOW);
  // Đổi cửa sổ thì ô đang trỏ biến mất mà không có mouseleave/blur, nên xoá luôn ô đang trỏ.
  const moveTo = useCallback((index: number) => {
    setFocus(index);
    setActive(null);
  }, []);
  const cell = active === null ? undefined : vector[active];
  return (
    <>
      <p className="text-sm">{t('vectorSteps.image.vectorBody', { n: vector.length.toLocaleString(i18n.language) })}</p>
      <VectorStrip vector={vector} start={win.start} onPick={moveTo} label={t('project.represent.vectorTitle')} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className="btn" onClick={() => moveTo(Math.max(0, win.start - WINDOW))} disabled={win.start === 0}>{t('vectorSteps.image.windowPrev', { n: WINDOW })}</button>
        <span className="font-mono" data-testid="window-range">{t('vectorSteps.cellRange', { from: win.start + 1, to: win.start + win.cells.length })}</span>
        <button type="button" className="btn" onClick={() => moveTo(win.start + WINDOW)} disabled={win.start + WINDOW >= vector.length}>{t('vectorSteps.image.windowNext', { n: WINDOW })}</button>
      </div>
      <VectorCells key={win.start} fly firstIndex={win.start} digits={3} label={t('vectorSteps.image.windowLabel', { from: win.start + 1, to: win.start + win.cells.length })} cells={win.cells} activeIndex={active} onActive={setActive} />
      <p className="min-h-5 text-sm" aria-live="polite" data-testid="image-cell-source">
        {cell !== undefined && active !== null ? t('vectorSteps.image.cellFrom', { n: active + 1, value: fmt(cell, 3) }) : t('vectorSteps.image.stripHint', { n: WINDOW })}
      </p>
      <p className="text-xs text-muted">{t('vectorSteps.image.vectorNote')}</p>
    </>
  );
}

/** Lưới 1.280 ô (64 cột) bấm được; khung viền đánh dấu cửa sổ đang phóng to. */
interface VectorStripProps {
  readonly vector: Float32Array;
  readonly start: number;
  readonly onPick: (index: number) => void;
  readonly label: string;
}

/** Memo: trỏ chuột vào các ô bên dưới làm VectorStage vẽ lại, không cần vẽ lại 1.280 ô của lưới. */
const VectorStrip = memo(function VectorStrip({ vector, start, onPick, label }: VectorStripProps) {
  const rows = Math.ceil(vector.length / STRIP_COLUMNS);
  const heat = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const v of vector) {
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    const span = max - min || 1;
    return Array.from(vector, (v, i) => (
      <rect key={i} x={(i % STRIP_COLUMNS) * STRIP_CELL} y={Math.floor(i / STRIP_COLUMNS) * STRIP_CELL} width={STRIP_CELL} height={STRIP_CELL} fill="var(--color-primary)" fillOpacity={0.05 + (0.95 * (v - min)) / span} />
    ));
  }, [vector]);
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * STRIP_COLUMNS);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * rows);
    onPick(Math.min(vector.length - 1, Math.max(0, row * STRIP_COLUMNS + col)));
  };
  return (
    <svg viewBox={`0 0 ${STRIP_COLUMNS * STRIP_CELL} ${rows * STRIP_CELL}`} className="h-auto w-full max-w-xl cursor-pointer rounded-sm border border-rule" role="img" aria-label={label} onClick={pick} data-testid="vector-strip">
      {heat}
      <rect
        x={(start % STRIP_COLUMNS) * STRIP_CELL}
        y={Math.floor(start / STRIP_COLUMNS) * STRIP_CELL}
        width={WINDOW * STRIP_CELL}
        height={STRIP_CELL}
        fill="none"
        stroke="var(--color-warning)"
        strokeWidth={2}
        data-testid="strip-window"
      />
    </svg>
  );
});

interface Nearest {
  readonly sample: SampleRecord;
  readonly steps: ReturnType<typeof cosineSteps>;
}

/** Ảnh huấn luyện có cosine lớn nhất với ảnh đang xem (bỏ qua chính nó). */
function nearestTrain(sample: SampleRecord, samples: readonly SampleRecord[], features: ReadonlyMap<string, Float32Array>): Nearest | null {
  const vector = features.get(sample.id);
  if (!vector) return null;
  let found: Nearest | null = null;
  for (const other of samples) {
    const otherVector = features.get(other.id);
    if (other.id === sample.id || other.split !== 'train' || !otherVector) continue;
    const steps = cosineSteps(vector, otherVector, SHOWN_TERMS);
    if (!found || steps.cosine > found.steps.cosine) found = { sample: other, steps };
  }
  return found;
}

interface CompareStageProps {
  readonly sample: SampleRecord;
  readonly vector: Float32Array;
  readonly best: Nearest | null;
  readonly nameOf: (classId: string) => string;
}

function CompareStage({ sample, vector, best, nameOf }: CompareStageProps) {
  const { t, i18n } = useTranslation();
  const fmt = useFmt();
  if (!best) return <p className="text-sm text-muted">{t('vectorSteps.image.noNeighbor')}</p>;
  const { steps } = best;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.image.compareBody')}</p>
      <div className="flex items-center gap-3 text-sm">
        <Thumb sample={sample} caption={t('vectorSteps.image.thisImage')} />
        <Thumb sample={best.sample} caption={t('vectorSteps.image.nearest', { name: nameOf(best.sample.classId) })} />
      </div>
      <ul className="space-y-0.5 font-mono text-sm" data-testid="product-terms">
        {steps.terms.map((term) => (
          <li key={term.index}>
            {t('vectorSteps.cell', { n: term.index + 1 })}: {fmt(term.a, 3)} × {fmt(term.b, 3)} = {fmt(term.product, 3)}
          </li>
        ))}
        <li>…</li>
      </ul>
      <p className="font-mono text-sm" data-testid="dot-sum">{t('vectorSteps.image.dotSum', { n: vector.length.toLocaleString(i18n.language), dot: fmt(steps.dot, 2) })}</p>
      <p className="font-mono text-sm" data-testid="cosine-result">{t('vectorSteps.image.cosine', { dot: fmt(steps.dot, 2), na: fmt(steps.normA, 2), nb: fmt(steps.normB, 2), cos: fmt(steps.cosine, 2) })}</p>
      <p className="text-xs text-muted">{t('vectorSteps.image.compareNote')}</p>
    </>
  );
}

function Thumb({ sample, caption }: { readonly sample: SampleRecord; readonly caption: string }) {
  const url = useObjectUrl(sample.image);
  return (
    <figure className="text-center text-xs">
      <img src={url} alt="" width={72} height={72} className="rounded-sm border border-rule" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
