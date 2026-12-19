import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ACTION_MAX_LENGTH, decide, DEFAULT_AGENT_THRESHOLD, logDecision, situationKey, type AgentDecision, type LogEntry } from '@/core/agent/agent';
import { RangeField } from '@/features/playground/controls';
import { ArrowRight, Bot, Trash2 } from '@/ui/icons';
import type { RunnerOutput } from './runner-output';

interface AgentPanelProps {
  readonly classes: readonly string[];
  readonly output: RunnerOutput | null;
}

const percent = (p: number) => `${Math.round(p * 100)}%`;
const ACTION_SUGGESTIONS = ['bulb-green', 'bulb-red', 'bell', 'door', 'greet', 'notify'] as const;

/**
 * Tác nhân AI: ghép mô hình của em với luật "thấy lớp nào thì làm gì". Máy chưa đủ chắc thì giao cho người.
 * Hành động ở đây là mô phỏng trên màn hình; mạch thật nhận tên lớp qua "Kết nối mạch".
 */
export function AgentPanel({ classes, output }: AgentPanelProps) {
  const { t } = useTranslation();
  const listId = useId();
  const [actions, setActions] = useState<readonly string[]>(() => classes.map(() => ''));
  const [threshold, setThreshold] = useState(DEFAULT_AGENT_THRESHOLD);
  const [log, setLog] = useState<readonly LogEntry[]>([]);
  const probabilities = output?.kind === 'class' ? output.scores.map((s) => s.probability) : [];
  const decision = decide({ actions, threshold }, probabilities);
  const decisionKey = situationKey(decision);

  // Chỉ ghi nhật ký khi tình huống đổi (lớp khác, hoặc từ chắc sang chưa chắc); độ tin cậy đổi nhẹ hay sửa luật thì không.
  // Cập nhật ngay trong lúc vẽ (cách React gợi ý cho trạng thái suy ra từ props), không cần effect.
  const [loggedKey, setLoggedKey] = useState('');
  if (decisionKey !== loggedKey) {
    setLoggedKey(decisionKey);
    if (decision) setLog((prev) => logDecision(prev, decision));
  }

  return (
    <section aria-labelledby="agent-title" className="lab-card space-y-4 p-4" data-testid="agent-panel">
      <div className="space-y-1">
        <h2 id="agent-title" className="flex items-center gap-2 font-semibold">
          <Bot aria-hidden="true" />
          {t('runner.agent.title')}
        </h2>
        <p className="text-sm text-muted">{t('runner.agent.lead')}</p>
      </div>

      <Pipeline classes={classes} output={output} decision={decision} />

      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t('runner.agent.rules')}</legend>
          <datalist id={listId}>
            {ACTION_SUGGESTIONS.map((key) => <option key={key} value={t(`runner.agent.suggestions.${key}`)} />)}
          </datalist>
          {classes.map((cls, k) => (
            <label key={cls} className="grid items-center gap-2 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr]">
              <span>{t('runner.agent.when', { cls })}</span>
              <input
                list={listId}
                value={actions[k] ?? ''}
                maxLength={ACTION_MAX_LENGTH}
                placeholder={t('runner.agent.nothing')}
                onChange={(e) => setActions(actions.map((a, j) => (j === k ? e.target.value : a)))}
                className="rounded border border-rule bg-paper px-2 py-1"
              />
            </label>
          ))}
          <p className="text-sm">
            <span className="font-medium">{t('runner.agent.otherwise')}</span> {t('runner.agent.askHuman')}
          </p>
        </fieldset>
        <RangeField
          label={t('runner.agent.threshold')}
          value={threshold}
          min={0.5}
          max={0.95}
          step={0.05}
          onChange={setThreshold}
          format={percent}
          hint={t('runner.agent.thresholdHint')}
        />
      </div>

      <AgentLog classes={classes} log={log} onClear={() => setLog([])} />
      <p className="text-xs text-muted">{t('runner.agent.simulated')}</p>
    </section>
  );
}

interface PipelineProps {
  readonly classes: readonly string[];
  readonly output: RunnerOutput | null;
  readonly decision: AgentDecision | null;
}

/** Bốn khối nối nhau: cảm nhận → mô hình → quyết định → hành động, theo kết quả đang có. */
function Pipeline({ classes, output, decision }: PipelineProps) {
  const { t } = useTranslation();
  const cls = decision ? (classes[decision.classIndex] ?? '') : '';
  const blocks = [
    { key: 'sense', body: output ? t('runner.agent.sensed') : t('runner.agent.waiting') },
    { key: 'model', body: decision ? t('runner.agent.guess', { cls, confidence: percent(decision.confidence) }) : '–' },
    { key: 'decide', body: decision ? t(`runner.agent.reasons.${decision.reason}`, { cls }) : '–' },
    { key: 'act', body: decision ? actionText(t, decision) : '–' },
  ] as const;
  return (
    <ol className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] sm:items-stretch" aria-label={t('runner.agent.pipeline')}>
      {blocks.map((b, i) => (
        <li key={b.key} className="contents">
          <div
            className={`rounded border p-2 ${b.key === 'act' && decision ? (decision.reason === 'unsure' ? 'border-warning' : 'border-primary') : 'border-rule'}`}
            data-testid={`agent-${b.key}`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(`runner.agent.blocks.${b.key}`)}</p>
            <p className={`text-sm ${b.key === 'act' ? 'text-base font-semibold' : ''}`}>{b.body}</p>
          </div>
          {i < blocks.length - 1 && <ArrowRight aria-hidden="true" className="hidden self-center text-muted sm:block" />}
        </li>
      ))}
    </ol>
  );
}

function actionText(t: ReturnType<typeof useTranslation>['t'], decision: AgentDecision): string {
  if (decision.reason === 'unsure') return t('runner.agent.askHuman');
  return decision.action ?? t('runner.agent.nothing');
}

function AgentLog({ classes, log, onClear }: { readonly classes: readonly string[]; readonly log: readonly LogEntry[]; readonly onClear: () => void }) {
  const { t } = useTranslation();
  if (log.length === 0) return <p className="text-sm text-muted">{t('runner.agent.logEmpty')}</p>;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{t('runner.agent.logTitle', { count: log.length })}</h3>
        <button type="button" className="btn btn-ghost px-2 py-0.5 text-xs" onClick={onClear}>
          <Trash2 />
          {t('runner.agent.clearLog')}
        </button>
      </div>
      <ol className="max-h-48 space-y-1 overflow-y-auto text-sm" data-testid="agent-log">
        {[...log].reverse().map((entry) => (
          <li key={entry.id} className="flex flex-wrap gap-x-2">
            <span className="font-mono text-muted">#{entry.id}</span>
            <span>{t('runner.agent.guess', { cls: classes[entry.decision.classIndex] ?? '', confidence: percent(entry.decision.confidence) })}</span>
            <span aria-hidden="true">→</span>
            <span className={entry.decision.reason === 'unsure' ? 'font-medium text-warning' : 'font-medium'}>{actionText(t, entry.decision)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
