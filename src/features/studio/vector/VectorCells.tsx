import { memo, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { maxAbsValue, type VectorCell } from '@/core/represent-steps/vector-cell';
import { NEGATIVE, POSITIVE } from '@/features/studio/image/lab/step-visuals';

/** Tổng thời gian để cả hàng ô bay vào chỗ (ms): vector dài thì mỗi ô bay sát nhau hơn. */
const FLY_TOTAL_MS = 1400;
const FLY_STEP_MAX_MS = 90;
const DEFAULT_DIGITS = 2;

interface VectorCellsProps {
  readonly cells: readonly VectorCell[];
  /** Tên của cả hàng (đọc cho trình đọc màn hình). */
  readonly label: string;
  /** Các ô bay lần lượt vào hàng. */
  readonly fly?: boolean;
  /** Số thứ tự của ô đầu tiên trong vector đầy đủ (bắt đầu từ 0), khi chỉ vẽ một đoạn. */
  readonly firstIndex?: number;
  readonly activeIndex?: number | null;
  /** Có thì các ô chọn được: trỏ chuột, chạm, hoặc Tab vào hàng rồi dùng phím mũi tên. */
  readonly onActive?: (index: number | null) => void;
  readonly digits?: number;
  /** Gộp các đoạn số 0 dài thành một ô "0 × n" (vector thưa như vector của câu). */
  readonly collapseZeros?: boolean;
  /** Nhãn nhỏ phía trên mỗi ô (mặc định "ô n"), cho các hàng số chưa phải vector cuối, ví dụ "dải n". */
  readonly caption?: (n: number) => string;
}

function cellStyle(value: number, max: number, delayMs: number | null): CSSProperties {
  const strength = Number.isFinite(value) ? Math.round(8 + (50 * Math.min(1, Math.abs(value) / max))) : 0;
  return {
    background: `color-mix(in srgb, ${value >= 0 ? POSITIVE : NEGATIVE} ${strength}%, transparent)`,
    ...(delayMs === null ? {} : { animationDelay: `${delayMs}ms` }),
  };
}

const NAV_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Đoạn số 0 dài từ chừng này ô trở lên được gộp thành một ô "0 × n". */
const MIN_ZERO_RUN = 3;

type Item = { readonly kind: 'cell'; readonly i: number; readonly pos: number } | { readonly kind: 'zeros'; readonly from: number; readonly count: number };

/** Các ô sẽ vẽ, theo thứ tự; khi gộp số 0 thì đoạn 0 dài thành một mục riêng. `pos` là thứ tự giữa các ô thật. */
function layoutItems(cells: readonly VectorCell[], collapseZeros: boolean): Item[] {
  const items: Item[] = [];
  let pos = 0;
  for (let i = 0; i < cells.length; ) {
    let run = 0;
    if (collapseZeros) while (i + run < cells.length && cells[i + run]!.value === 0) run++;
    if (run >= MIN_ZERO_RUN) {
      items.push({ kind: 'zeros', from: i, count: run });
      i += run;
    } else {
      items.push({ kind: 'cell', i, pos: pos++ });
      i++;
    }
  }
  return items;
}

/** Một vector vẽ thành hàng ô có đánh số: ô nào đậm thì số lớn (xanh dương: dương, cam: âm). */
export function VectorCells({ cells, label, fly = false, firstIndex = 0, activeIndex = null, onActive, digits = DEFAULT_DIGITS, collapseZeros = false, caption }: VectorCellsProps) {
  const { t, i18n } = useTranslation();
  const listRef = useRef<HTMLOListElement>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const items = useMemo(() => layoutItems(cells, collapseZeros), [cells, collapseZeros]);
  const cellCount = items.reduce((n, it) => n + (it.kind === 'cell' ? 1 : 0), 0);
  const max = maxAbsValue(cells.filter((c) => Number.isFinite(c.value)));
  const step = Math.min(FLY_STEP_MAX_MS, FLY_TOTAL_MS / Math.max(1, items.length));
  const format = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits });
  const stop = Math.min(focusIndex, cellCount - 1);

  const moveFocus = (to: number) => {
    const p = Math.max(0, Math.min(cellCount - 1, to));
    setFocusIndex(p);
    listRef.current?.querySelectorAll<HTMLElement>('[data-testid="vector-cell"]')[p]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    if (!onActive) return;
    const delta = NAV_STEP[e.key];
    const target = delta !== undefined ? stop + delta : e.key === 'Home' ? 0 : e.key === 'End' ? cellCount - 1 : null;
    if (target === null) return;
    // giữ phím mũi tên trong hàng ô: không để bộ chặng hiểu thành "sang chặng khác"
    e.preventDefault();
    e.stopPropagation();
    moveFocus(target);
  };

  return (
    <ol ref={listRef} aria-label={label} className="flex flex-wrap gap-1" data-testid="vector-cells" onKeyDown={onKeyDown}>
      {items.map((item, k) => {
        const delay = fly ? Math.round(k * step) : null;
        if (item.kind === 'zeros') {
          const from = firstIndex + item.from + 1;
          const to = from + item.count - 1;
          return (
            <li
              key={`z${item.from}`}
              data-testid="vector-zeros"
              aria-label={t('vectorSteps.zerosAria', { from, to, count: item.count })}
              className={`flex min-w-14 flex-col items-center justify-center rounded border border-dashed border-rule px-1.5 py-1 text-center text-muted ${fly ? 'vector-fly' : ''}`}
              style={delay === null ? undefined : { animationDelay: `${delay}ms` }}
            >
              <span className="text-[10px]">{t('vectorSteps.cellRange', { from, to })}</span>
              <span className="font-mono text-sm">0 × {item.count.toLocaleString(i18n.language)}</span>
            </li>
          );
        }
        const cell = cells[item.i]!;
        const n = firstIndex + item.i;
        return (
          <Cell
            key={item.i}
            index={n}
            value={cell.value}
            label={cell.label}
            text={format.format(cell.value)}
            aria={t('vectorSteps.cellAria', { n: n + 1, value: format.format(cell.value), label: cell.label ?? '' }).trim()}
            caption={caption ? caption(n + 1) : t('vectorSteps.cell', { n: n + 1 })}
            active={activeIndex === n}
            tabStop={onActive ? item.pos === stop : null}
            style={cellStyle(cell.value, max, delay)}
            fly={fly}
            onActive={onActive}
            pos={item.pos}
            onFocusCell={setFocusIndex}
          />
        );
      })}
    </ol>
  );
}

interface CellProps {
  readonly index: number;
  readonly value: number;
  readonly label: string | undefined;
  readonly text: string;
  readonly aria: string;
  readonly caption: string;
  readonly active: boolean;
  /** null: ô không chọn được; true: điểm dừng Tab duy nhất của hàng. */
  readonly tabStop: boolean | null;
  readonly style: CSSProperties;
  readonly fly: boolean;
  readonly onActive: ((index: number | null) => void) | undefined;
  /** Thứ tự của ô giữa các ô thật (bỏ qua đoạn số 0 đã gộp), dùng cho điểm dừng Tab. */
  readonly pos: number;
  readonly onFocusCell: (pos: number) => void;
}

/** Một ô; memo để trỏ chuột qua vector dài (1.280 ô) chỉ vẽ lại vài ô đổi trạng thái. */
const Cell = memo(function Cell({ index, label, text, aria, caption, active, tabStop, style, fly, onActive, pos, onFocusCell }: CellProps) {
  const interactive = onActive !== undefined && tabStop !== null;
  return (
    <li
      tabIndex={interactive ? (tabStop ? 0 : -1) : undefined}
      onMouseEnter={interactive ? () => onActive(index) : undefined}
      onMouseLeave={interactive ? () => onActive(null) : undefined}
      onClick={interactive ? () => onActive(index) : undefined}
      onFocus={interactive ? () => { onFocusCell(pos); onActive(index); } : undefined}
      aria-label={aria}
      data-testid="vector-cell"
      data-active={active || undefined}
      className={`flex min-w-14 flex-col items-center rounded border px-1.5 py-1 text-center ${
        active ? 'border-ink ring-2 ring-primary' : 'border-rule'
      } ${fly ? 'vector-fly' : ''} ${interactive ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-primary' : ''}`}
      style={style}
    >
      <span className="text-[10px] text-muted">{caption}</span>
      <span className="font-mono text-sm font-semibold">{text}</span>
      {label && <span className="max-w-28 truncate text-[10px]" title={label}>{label}</span>}
    </li>
  );
}, (a, b) =>
  a.index === b.index && a.pos === b.pos && a.onFocusCell === b.onFocusCell && a.text === b.text && a.label === b.label && a.active === b.active && a.tabStop === b.tabStop &&
  a.fly === b.fly && a.onActive === b.onActive && a.aria === b.aria && a.style.background === b.style.background && a.style.animationDelay === b.style.animationDelay);
