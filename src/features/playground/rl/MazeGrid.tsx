import { useTranslation } from 'react-i18next';
import { ACTIONS, bestAction, maxQ, type Maze, type QTable } from '@/core/algorithms/q-learning';
import { Star, X } from '@/ui/icons';

/** Cạnh của icon đích / hố vẽ giữa ô. */
const MARK = 22;

const CELL = 56;
const ARROW: Readonly<Record<(typeof ACTIONS)[number], string>> = { up: '↑', right: '→', down: '↓', left: '←' };

interface MazeGridProps {
  readonly maze: Maze;
  readonly q: QTable;
  /** Ô robot đang đứng (khi xem lại một lượt), null thì đứng ở ô xuất phát. */
  readonly robot: number | null;
  /** Các ô đã đi qua trong lượt đang xem. */
  readonly trail: readonly number[];
}

/** Mê cung: màu ô theo giá trị tốt nhất robot học được, mũi tên là hướng robot sẽ chọn khi không khám phá. */
export function MazeGrid({ maze, q, robot, trail }: MazeGridProps) {
  const { t } = useTranslation();
  const best = maze.cells.map((_, i) => maxQ(q, i));
  const scale = Math.max(1, ...best.map((v) => Math.abs(v)));
  const visited = new Set(trail);
  const at = robot ?? maze.start;

  return (
    <svg
      role="img"
      aria-label={t('playground.rl.gridLabel')}
      viewBox={`0 0 ${maze.cols * CELL} ${maze.rows * CELL}`}
      className="w-full max-w-md rounded border border-rule bg-surface"
      data-testid="rl-maze"
    >
      {maze.cells.map((cell, i) => {
        const x = (i % maze.cols) * CELL;
        const y = Math.floor(i / maze.cols) * CELL;
        const learned = q.slice(i * 4, i * 4 + 4).some((v) => v !== 0);
        const value = best[i] ?? 0;
        const fill =
          cell === '#' ? 'var(--color-ink)'
          : cell === 'H' ? 'var(--color-danger)'
          : cell === 'G' ? 'var(--color-primary)'
          : value > 0 ? `color-mix(in srgb, var(--color-primary) ${Math.round((value / scale) * 45)}%, transparent)`
          : value < 0 ? `color-mix(in srgb, var(--color-warning) ${Math.round((-value / scale) * 45)}%, transparent)`
          : 'transparent';
        return (
          <g key={i} data-cell={i}>
            <rect x={x} y={y} width={CELL} height={CELL} fill={fill} stroke="var(--color-rule)" />
            {visited.has(i) && cell !== '#' && <circle cx={x + CELL / 2} cy={y + CELL / 2} r={4} fill="var(--color-ink)" opacity={0.35} />}
            {cell === 'G' && <Star x={x + (CELL - MARK) / 2} y={y + (CELL - MARK) / 2} width={MARK} height={MARK} color="var(--color-paper)" fill="var(--color-paper)" className="chart-marker" />}
            {cell === 'H' && <X x={x + (CELL - MARK) / 2} y={y + (CELL - MARK) / 2} width={MARK} height={MARK} strokeWidth={3} color="var(--color-paper)" className="chart-marker" />}
            {(cell === '.' || cell === 'S') && learned && (
              <text x={x + CELL - 10} y={y + 16} textAnchor="middle" fontSize={14} fill="var(--color-ink)" data-testid="rl-arrow">
                {ARROW[ACTIONS[bestAction(q, i)]!]}
              </text>
            )}
            {cell === 'S' && <rect x={x + 2} y={y + 2} width={CELL - 4} height={CELL - 4} fill="none" stroke="var(--color-accent)" strokeWidth={3} data-testid="rl-start" />}
          </g>
        );
      })}
      <circle
        cx={(at % maze.cols) * CELL + CELL / 2}
        cy={Math.floor(at / maze.cols) * CELL + CELL / 2}
        r={CELL / 4}
        fill="var(--color-accent)"
        stroke="var(--color-paper)"
        strokeWidth={3}
        data-testid="rl-robot"
        data-cell={at}
      />
    </svg>
  );
}
