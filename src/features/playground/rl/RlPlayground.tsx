import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { emptyQ, greedyPath, parseMaze, runEpisode, type Episode, type QTable } from '@/core/algorithms/q-learning';
import { createRng } from '@/core/random/seeded-rng';
import { LineChart } from '@/features/studio/image/lab/LineChart';
import { ControlPanel, RangeField, Stat, useInterval } from '../controls';
import { MazeGrid } from './MazeGrid';

/** Mê cung mẫu: robot xuất phát ở góc trên trái, đích ở góc dưới phải, hai hố ở giữa đường. */
const MAZE = parseMaze(['S...#.', '.##.#.', '..H...', '#.##H.', '.....G']);
const MAX_STEPS = 60;
const BATCH = 50;
const SEED = 2026;
const STEP_DELAY_MS = 180;

type Replay = { readonly kind: 'episode' | 'greedy'; readonly path: readonly number[]; readonly index: number };

export function RlPlayground() {
  const { t } = useTranslation();
  const [alpha, setAlpha] = useState(0.5);
  const [gamma, setGamma] = useState(0.9);
  const [epsilon, setEpsilon] = useState(0.2);
  const [q, setQ] = useState<QTable>(() => emptyQ(MAZE));
  const [rewards, setRewards] = useState<readonly number[]>([]);
  const [last, setLast] = useState<Episode | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const rng = useRef(createRng(SEED));
  const params = { alpha, gamma, epsilon };
  const greedy = useMemo(() => greedyPath(MAZE, q, MAX_STEPS), [q]);

  useInterval(() => {
    setReplay((r) => (r && r.index < r.path.length - 1 ? { ...r, index: r.index + 1 } : null));
  }, replay ? STEP_DELAY_MS : null);

  const play = (count: number) => {
    let current = q;
    const totals: number[] = [];
    let episode: Episode | null = null;
    for (let i = 0; i < count; i++) {
      episode = runEpisode(MAZE, current, params, rng.current, MAX_STEPS);
      current = episode.q;
      totals.push(episode.totalReward);
    }
    setQ(current);
    setRewards((prev) => [...prev, ...totals]);
    setLast(episode);
    setReplay(count === 1 && episode ? { kind: 'episode', path: episode.path, index: 0 } : null);
  };

  const reset = () => {
    rng.current = createRng(SEED);
    setQ(emptyQ(MAZE));
    setRewards([]);
    setLast(null);
    setReplay(null);
  };

  const robot = replay ? (replay.path[replay.index] ?? null) : null;
  const trail = replay ? replay.path.slice(0, replay.index + 1) : (last?.path ?? []);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <MazeGrid maze={MAZE} q={q} robot={robot} trail={trail} />
        <p className="text-sm text-muted">{t('playground.rl.legend')}</p>
        {rewards.length > 1 && (
          <LineChart
            title={t('playground.rl.chartTitle')}
            series={[{ label: t('playground.rl.reward'), color: 'var(--color-primary)', values: rewards }]}
            maxX={rewards.length - 1}
            markerX={null}
            xAxisLabel={t('playground.rl.episodes', { n: rewards.length })}
            fitY
          />
        )}
      </div>

      <div className="space-y-4">
        <ControlPanel>
          <RangeField label={t('playground.rl.alpha')} value={alpha} min={0.1} max={1} step={0.1} onChange={setAlpha} format={(v) => v.toFixed(1)} />
          <RangeField label={t('playground.rl.gamma')} value={gamma} min={0.5} max={0.99} step={0.01} onChange={setGamma} format={(v) => v.toFixed(2)} />
          <RangeField label={t('playground.rl.epsilon')} value={epsilon} min={0} max={0.5} step={0.05} onChange={setEpsilon} format={(v) => v.toFixed(2)} hint={t('playground.rl.epsilonHint')} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary text-sm" disabled={replay !== null} onClick={() => play(1)}>{t('playground.rl.playOne')}</button>
            <button type="button" className="btn btn-ghost text-sm" disabled={replay !== null} onClick={() => play(BATCH)}>{t('playground.rl.playMany', { n: BATCH })}</button>
            <button
              type="button"
              className="btn btn-ghost text-sm"
              disabled={replay !== null}
              onClick={() => setReplay({ kind: 'greedy', path: greedy.path, index: 0 })}
            >
              {t('playground.rl.walkGreedy')}
            </button>
            <button type="button" className="btn btn-ghost text-sm" onClick={reset}>{t('playground.rl.reset')}</button>
          </div>
        </ControlPanel>

        <section aria-labelledby="rl-status-title" className="lab-card space-y-3 p-4">
          <h2 id="rl-status-title" className="font-semibold">{t('playground.rl.statusTitle')}</h2>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label={t('playground.rl.played')} value={String(rewards.length)} />
            <Stat label={t('playground.rl.lastReward')} value={last ? String(last.totalReward) : '–'} />
          </dl>
          <p className="text-sm" role="status" data-testid="rl-status">
            {replay?.kind === 'greedy'
              ? t('playground.rl.walking')
              : last
                ? t(`playground.rl.outcome.${last.outcome}`, { steps: last.path.length - 1 })
                : t('playground.rl.notYet')}
          </p>
          <p className="text-sm" data-testid="rl-greedy">{t(greedy.reachesGoal ? 'playground.rl.greedyOk' : 'playground.rl.greedyNotYet', { steps: greedy.path.length - 1 })}</p>
        </section>
        <p className="text-xs text-muted">{t('playground.rl.rewardsNote')}</p>
      </div>
    </div>
  );
}
