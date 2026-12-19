/**
 * Học tăng cường bằng Q-learning trên một mê cung lưới nhỏ: robot thử đi, nhận thưởng hoặc phạt,
 * và dần ghi nhớ "ở ô này đi hướng nào thì tốt" (bảng Q). Không ai chỉ đường đúng cho robot.
 *
 *   Q(s, a) ← Q(s, a) + α · (r + γ · max Q(s', ·) − Q(s, a))
 *
 * Chọn hành động theo ε-tham lam: với xác suất ε đi thử ngẫu nhiên (khám phá), còn lại đi hướng Q lớn nhất (khai thác).
 */
import type { Rng } from '@/core/random/seeded-rng';

/** S: xuất phát, G: đích, H: hố, #: tường, .: ô trống. */
export type Cell = 'S' | 'G' | 'H' | '#' | '.';

export interface Maze {
  readonly rows: number;
  readonly cols: number;
  readonly cells: readonly Cell[];
  readonly start: number;
}

export const ACTIONS = ['up', 'right', 'down', 'left'] as const;
export type Action = (typeof ACTIONS)[number];
const MOVES: Readonly<Record<Action, readonly [number, number]>> = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };

export const REWARDS = { step: -1, goal: 10, hole: -10 } as const;

export interface QParams {
  /** Tốc độ học α: mỗi lần cập nhật dịch Q về phía giá trị mới bao nhiêu. */
  readonly alpha: number;
  /** Hệ số chiết khấu γ: phần thưởng tương lai đáng giá bao nhiêu so với bây giờ. */
  readonly gamma: number;
  /** Tỉ lệ khám phá ε: xác suất đi thử một hướng ngẫu nhiên. */
  readonly epsilon: number;
}

/** Bảng Q: ô × 4 hướng, đọc Q[cell * 4 + action]. */
export type QTable = Float64Array;

export interface Episode {
  readonly q: QTable;
  /** Các ô robot đã đi qua, kể cả ô xuất phát. */
  readonly path: readonly number[];
  readonly totalReward: number;
  readonly outcome: 'goal' | 'hole' | 'timeout';
}

export function parseMaze(rows: readonly string[]): Maze {
  const cols = rows[0]?.length ?? 0;
  if (rows.length === 0 || cols === 0 || rows.some((r) => r.length !== cols)) throw new RangeError('Mê cung phải là hình chữ nhật');
  const cells = rows.join('').split('') as Cell[];
  if (cells.some((c) => !'SGH#.'.includes(c))) throw new RangeError('Ô lạ trong mê cung');
  const start = cells.indexOf('S');
  if (start < 0 || !cells.includes('G')) throw new RangeError('Mê cung cần một ô S và ít nhất một ô G');
  return { rows: rows.length, cols, cells, start };
}

export const emptyQ = (maze: Maze): QTable => new Float64Array(maze.cells.length * ACTIONS.length);

export const isTerminal = (maze: Maze, cell: number): boolean => maze.cells[cell] === 'G' || maze.cells[cell] === 'H';

/** Đi một bước: ra ngoài lưới hoặc đâm vào tường thì đứng yên (vẫn mất một bước). */
export function step(maze: Maze, cell: number, action: Action): { readonly next: number; readonly reward: number } {
  const [dr, dc] = MOVES[action];
  const r = Math.floor(cell / maze.cols) + dr;
  const c = (cell % maze.cols) + dc;
  const inside = r >= 0 && r < maze.rows && c >= 0 && c < maze.cols;
  const target = inside ? r * maze.cols + c : cell;
  const next = maze.cells[target] === '#' ? cell : target;
  const kind = maze.cells[next];
  return { next, reward: kind === 'G' ? REWARDS.goal : kind === 'H' ? REWARDS.hole : REWARDS.step };
}

/** Hướng có Q lớn nhất ở một ô (bằng nhau thì hướng đứng trước trong ACTIONS). */
export function bestAction(q: QTable, cell: number): number {
  let best = 0;
  for (let a = 1; a < ACTIONS.length; a++) if ((q[cell * 4 + a] ?? 0) > (q[cell * 4 + best] ?? 0)) best = a;
  return best;
}

export const maxQ = (q: QTable, cell: number): number => q[cell * 4 + bestAction(q, cell)] ?? 0;

function chooseAction(q: QTable, cell: number, epsilon: number, rng: Rng): number {
  return rng() < epsilon ? Math.floor(rng() * ACTIONS.length) : bestAction(q, cell);
}

/** Một lượt chơi từ ô xuất phát tới đích, hố hoặc hết số bước; trả bảng Q mới (không sửa bảng cũ). */
export function runEpisode(maze: Maze, qIn: QTable, params: QParams, rng: Rng, maxSteps: number): Episode {
  const q = new Float64Array(qIn);
  const path = [maze.start];
  let cell = maze.start;
  let total = 0;
  for (let i = 0; i < maxSteps; i++) {
    const a = chooseAction(q, cell, params.epsilon, rng);
    const { next, reward } = step(maze, cell, ACTIONS[a]!);
    const future = isTerminal(maze, next) ? 0 : maxQ(q, next);
    const k = cell * 4 + a;
    q[k] = (q[k] ?? 0) + params.alpha * (reward + params.gamma * future - (q[k] ?? 0));
    total += reward;
    path.push(next);
    cell = next;
    if (isTerminal(maze, cell)) return { q, path, totalReward: total, outcome: maze.cells[cell] === 'G' ? 'goal' : 'hole' };
  }
  return { q, path, totalReward: total, outcome: 'timeout' };
}

/** Đường robot đi khi chỉ khai thác (luôn chọn hướng Q lớn nhất), dừng nếu quay lại ô đã qua. */
export function greedyPath(maze: Maze, q: QTable, maxSteps: number): { readonly path: readonly number[]; readonly reachesGoal: boolean } {
  const path = [maze.start];
  const seen = new Set(path);
  let cell = maze.start;
  for (let i = 0; i < maxSteps && !isTerminal(maze, cell); i++) {
    cell = step(maze, cell, ACTIONS[bestAction(q, cell)]!).next;
    path.push(cell);
    if (seen.has(cell)) break;
    seen.add(cell);
  }
  return { path, reachesGoal: maze.cells[cell] === 'G' };
}
