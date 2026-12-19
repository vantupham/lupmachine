import { createRng } from '@/core/random/seeded-rng';
import { ACTIONS, bestAction, emptyQ, greedyPath, parseMaze, REWARDS, runEpisode, step, type QTable } from './q-learning';

// 0 S, 1 ., 2 #
// 3 ., 4 ., 5 .
// 6 H, 7 ., 8 G
const maze = parseMaze(['S.#', '...', 'H.G']);

describe('mê cung', () => {
  test('đọc lưới: kích thước, ô xuất phát; lưới sai thì báo lỗi', () => {
    expect(maze).toMatchObject({ rows: 3, cols: 3, start: 0 });
    expect(() => parseMaze(['S.', '.'])).toThrow(RangeError);
    expect(() => parseMaze(['..', '.G'])).toThrow(RangeError);
    expect(() => parseMaze(['SX', '.G'])).toThrow(RangeError);
  });

  test('đi một bước: ra ngoài hoặc đâm tường thì đứng yên; đích thưởng, hố phạt', () => {
    expect(step(maze, 0, 'up')).toEqual({ next: 0, reward: REWARDS.step });
    expect(step(maze, 1, 'right')).toEqual({ next: 1, reward: REWARDS.step });
    expect(step(maze, 3, 'down')).toEqual({ next: 6, reward: REWARDS.hole });
    expect(step(maze, 5, 'down')).toEqual({ next: 8, reward: REWARDS.goal });
  });
});

describe('Q-learning', () => {
  test('một bước cập nhật đúng công thức Q ← Q + α(r + γ·maxQ(s′) − Q)', () => {
    // ε = 0 và Q toàn 0: robot chọn "up" ở ô xuất phát, đâm biên, nhận −1
    const ep = runEpisode(maze, emptyQ(maze), { alpha: 0.5, gamma: 0.9, epsilon: 0 }, createRng(1), 1);
    expect(ep.q[0 * 4 + ACTIONS.indexOf('up')]).toBeCloseTo(0.5 * (-1 + 0.9 * 0 - 0), 12);
    expect(ep).toMatchObject({ path: [0, 0], totalReward: -1, outcome: 'timeout' });
  });

  test('không sửa bảng Q cũ', () => {
    const q = emptyQ(maze);
    runEpisode(maze, q, { alpha: 0.5, gamma: 0.9, epsilon: 0.5 }, createRng(2), 20);
    expect(Array.from(q).every((v) => v === 0)).toBe(true);
  });

  test('học đủ lâu thì đi thẳng tới đích, tránh hố', () => {
    const rng = createRng(7);
    let q: QTable = emptyQ(maze);
    for (let i = 0; i < 300; i++) q = runEpisode(maze, q, { alpha: 0.5, gamma: 0.9, epsilon: 0.2 }, rng, 50).q;
    const { path, reachesGoal } = greedyPath(maze, q, 20);
    expect(reachesGoal).toBe(true);
    expect(path).not.toContain(6);
    expect(path).toHaveLength(5); // đường ngắn nhất: 4 bước
  });

  test('cùng hạt giống thì cùng kết quả', () => {
    const run = () => runEpisode(maze, emptyQ(maze), { alpha: 0.5, gamma: 0.9, epsilon: 0.5 }, createRng(3), 30);
    expect(run().path).toEqual(run().path);
  });

  test('chưa học gì: đường tham lam lặp lại ô cũ thì dừng', () => {
    expect(greedyPath(maze, emptyQ(maze), 10)).toEqual({ path: [0, 0], reachesGoal: false });
    expect(bestAction(emptyQ(maze), 4)).toBe(0);
  });
});
