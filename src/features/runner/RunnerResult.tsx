import { useTranslation } from 'react-i18next';
import { colorFor } from '@/features/studio/image/lab/class-style';
import type { RunnerOutput } from './runner-output';

export function RunnerResult({ output }: { readonly output: RunnerOutput | null }) {
  const { t, i18n } = useTranslation();
  if (!output) return <p className="text-sm text-muted">{t('runner.resultEmpty')}</p>;
  if (output.kind === 'hint') {
    return (
      <p role="status" className="font-semibold text-warning" data-testid="runner-result">
        {output.message}
      </p>
    );
  }
  if (output.kind === 'value') {
    return (
      <p className="text-xl font-bold" data-testid="runner-result">
        {t('runner.value', { value: (Math.round(output.value * 100) / 100).toLocaleString(i18n.language) })}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xl font-bold" data-testid="runner-result">
        {t('runner.predicted', { label: output.label })}
      </p>
      <ul aria-label={t('runner.probabilities')} className="space-y-1">
        {output.scores.map((s, k) => (
          <li key={s.label} className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-2 text-sm">
            <span className="truncate">{s.label}</span>
            <span className="h-3 overflow-hidden rounded bg-surface">
              <span className="block h-full rounded" style={{ width: `${s.probability * 100}%`, backgroundColor: colorFor(k) }} />
            </span>
            <span className="text-right font-mono">{Math.round(s.probability * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
