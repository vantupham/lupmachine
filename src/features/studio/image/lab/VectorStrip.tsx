import { memo, useMemo, type MouseEvent } from 'react';

const STRIP_COLUMNS = 64;
const STRIP_CELL = 6;

interface VectorStripProps {
  readonly vector: Float32Array;
  readonly start: number;
  readonly onPick: (index: number) => void;
  readonly label: string;
  /** Số ô của khung viền (mặc định 16). */
  readonly windowSize?: number;
}

/**
 * Lưới 1.280 ô (64 cột) bấm được; khung viền đánh dấu cửa sổ đang phóng to.
 * Memo: trỏ chuột vào các ô bên dưới làm VectorStage vẽ lại, không cần vẽ lại 1.280 ô của lưới.
 */
export const VectorStrip = memo(function VectorStrip({ vector, start, onPick, label, windowSize = 16 }: VectorStripProps) {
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
        width={windowSize * STRIP_CELL}
        height={STRIP_CELL}
        fill="none"
        stroke="var(--color-warning)"
        strokeWidth={2}
        data-testid="strip-window"
      />
    </svg>
  );
});
