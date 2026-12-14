import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { colorFor } from '@/features/studio/image/lab/class-style';
import { ClassMarker } from '@/ui/ClassMarker';
import { BrainCircuit } from '@/ui/icons';
import { measureFlow, type Box, type FlowGeometry } from './flow-geometry';
import type { FlowPhase } from './flow-phase';

/** Mỗi lớp thả chừng này chấm bay nối đuôi nhau khi đang học. */
const CHIPS_PER_SOURCE = 2;
/** Giây giữa hai chấm của cùng một lớp, và độ lệch giữa các lớp (để các chấm không bay cùng lúc). */
const CHIP_GAP_S = 0.7;
const SOURCE_STAGGER_S = 0.22;
/** Học xong: mô hình bay sang cột 3 chừng này lần rồi dừng. */
const HANDOFF_REPEATS = 3;

interface Measured {
  readonly geometry: FlowGeometry;
  /** Ảnh thu nhỏ đầu tiên của từng lớp (Studio ảnh), để chấm bay là chính ảnh của lớp đó. */
  readonly thumbs: readonly (string | null)[];
}

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
};

function measure(container: HTMLElement): Measured | null {
  const cards = Array.from(container.querySelectorAll(':scope > [data-flow-card]'));
  const [data, train, preview] = cards;
  if (!data || !train || !preview) return null;
  const rows = Array.from(data.querySelectorAll('[data-flow-source]'));
  const hub = train.querySelector('[data-flow-hub]');
  const geometry = measureFlow({
    container: boxOf(container),
    cards: [boxOf(data), boxOf(train), boxOf(preview)],
    rows: rows.map(boxOf),
    hub: hub ? boxOf(hub) : null,
  });
  if (!geometry) return null;
  return { geometry, thumbs: rows.map((row) => row.querySelector('img')?.getAttribute('src') ?? null) };
}

/** Đo lại khi khung hay một cột đổi cỡ (thêm lớp, hiện các chặng, đổi cỡ cửa sổ). */
function useFlowMeasure(containerRef: RefObject<HTMLElement | null>): Measured | null {
  const [measured, setMeasured] = useState<Measured | null>(null);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = measure(container);
        setMeasured((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      });
    };
    update();
    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(frame);
    const resize = new ResizeObserver(update);
    resize.observe(container);
    for (const card of container.querySelectorAll(':scope > [data-flow-card]')) resize.observe(card);
    // Ảnh thu nhỏ mới (chụp thêm) không đổi cỡ cột nhưng đổi ảnh của chấm bay.
    const mutation = new MutationObserver(update);
    mutation.observe(container, { subtree: true, childList: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
    };
  }, [containerRef]);
  return measured;
}

interface FlowOverlayProps {
  readonly containerRef: RefObject<HTMLElement | null>;
  readonly phase: FlowPhase;
}

/**
 * Đường cong nối 3 cột và dữ liệu "bay" theo đường đó: đang học thì ảnh / chấm của từng lớp bay vào
 * nút học, học xong thì mô hình bay sang cột Xem thử. Chỉ để nhìn (aria-hidden): các cột đã nói đủ bằng chữ.
 */
export function FlowOverlay({ containerRef, phase }: FlowOverlayProps) {
  const measured = useFlowMeasure(containerRef);
  if (!measured) return null;
  const { geometry, thumbs } = measured;
  const isBlocked = phase === 'blocked';
  const isTraining = phase === 'training';
  const isDone = phase === 'done';

  return (
    <div aria-hidden="true" data-testid="quick-flow" data-flow-phase={phase} className="pointer-events-none absolute inset-0 z-10 hidden lg:block">
      <svg width={geometry.width} height={geometry.height} className="absolute inset-0 overflow-visible">
        {geometry.sources.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={colorFor(i)}
            strokeWidth={2}
            strokeLinecap="round"
            strokeOpacity={isBlocked ? 0.35 : 0.7}
            strokeDasharray={isBlocked ? '3 5' : undefined}
            className={isTraining ? 'quick-flow-line' : undefined}
          />
        ))}
        <path
          d={geometry.handoff}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={isDone ? 3 : 2}
          strokeLinecap="round"
          strokeOpacity={isDone ? 0.9 : 0.3}
          strokeDasharray={isDone ? undefined : '3 5'}
          className={isDone ? 'quick-flow-line' : undefined}
        />
      </svg>
      {isTraining &&
        geometry.sources.flatMap((d, i) =>
          Array.from({ length: CHIPS_PER_SOURCE }, (_, k) => (
            <FlowChip key={`${i}-${k}`} path={d} delay={i * SOURCE_STAGGER_S + k * CHIP_GAP_S} repeats="infinite">
              <SourceChip index={i} thumb={thumbs[i] ?? null} />
            </FlowChip>
          )),
        )}
      {isDone && (
        <FlowChip path={geometry.handoff} delay={0} repeats={HANDOFF_REPEATS}>
          <span className="flex size-7 items-center justify-center rounded-full bg-primary text-white shadow-md ring-2 ring-surface">
            <BrainCircuit />
          </span>
        </FlowChip>
      )}
    </div>
  );
}

interface FlowChipProps {
  readonly path: string;
  readonly delay: number;
  readonly repeats: number | 'infinite';
  readonly children: React.ReactNode;
}

function FlowChip({ path, delay, repeats, children }: FlowChipProps) {
  const style: CSSProperties = { offsetPath: `path('${path}')`, animationDelay: `${delay}s`, animationIterationCount: repeats };
  return (
    <span className="quick-flow-chip" style={style} data-flow-chip="">
      {children}
    </span>
  );
}

function SourceChip({ index, thumb }: { readonly index: number; readonly thumb: string | null }) {
  if (thumb) {
    return <img src={thumb} alt="" width={28} height={28} className="size-7 rounded-sm object-cover shadow-md ring-2" style={{ '--tw-ring-color': colorFor(index) } as CSSProperties} />;
  }
  return (
    <span className="flex size-6 items-center justify-center rounded-full bg-surface shadow-md ring-1 ring-rule">
      <ClassMarker index={index} />
    </span>
  );
}
