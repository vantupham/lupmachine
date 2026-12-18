import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { ModelFile } from '@/core/model-export/schema';
import { formatPercent } from '@/features/playground/controls';
import { AgentPanel } from './AgentPanel';
import { AudioPanel } from './AudioPanel';
import { FormPanel } from './FormPanel';
import { ImagePanel } from './ImagePanel';
import { PosePanel } from './PosePanel';
import { RunnerResult } from './RunnerResult';
import { SerialConnect } from './SerialConnect';
import type { OpenedPackage } from './open-package';
import type { RunnerOutput } from './runner-output';

function metricLine(file: ModelFile, t: TFunction): string | null {
  const test = file.metrics.test;
  if (test === null) return null;
  return file.metrics.metric === 'accuracy' ? t('runner.accuracy', { value: formatPercent(test) }) : t('runner.r2', { value: test.toFixed(2) });
}

function TryPanel({ opened, onOutput }: { readonly opened: OpenedPackage; readonly onOutput: (output: RunnerOutput) => void }) {
  if (opened.kind === 'image') return <ImagePanel opened={opened} onOutput={onOutput} />;
  const { file } = opened;
  switch (file.kind) {
    case 'text':
    case 'tabular':
      return <FormPanel file={file} onOutput={onOutput} />;
    case 'audio':
      return <AudioPanel file={file} onOutput={onOutput} />;
    case 'pose':
      return <PosePanel file={file} onOutput={onOutput} />;
  }
}

/** Một gói đã mở: tóm tắt, chỗ thử, kết quả và nút gửi tới mạch. */
export function ModelRunner({ opened }: { readonly opened: OpenedPackage }) {
  const { t } = useTranslation();
  const [output, setOutput] = useState<RunnerOutput | null>(null);
  const onOutput = useCallback((o: RunnerOutput) => setOutput(o), []);
  const project = opened.kind === 'image' ? opened.project : opened.file.project;
  const kind = opened.kind === 'image' ? 'image' : opened.file.kind;
  const classes = opened.kind === 'image' ? opened.labels : opened.file.classNames;
  const metric = opened.kind === 'lup' ? metricLine(opened.file, t) : null;

  return (
    <div className="space-y-6">
      <section aria-labelledby="runner-model-title" className="space-y-1">
        <h2 id="runner-model-title" className="font-display text-2xl font-bold">
          {project}
        </h2>
        <p className="text-muted">
          {t(`runner.kind.${kind}`)}
          {classes.length > 0 && ` · ${t('runner.classes', { list: classes.join(', ') })}`}
          {metric && ` · ${metric}`}
        </p>
        {opened.modelCard && (
          <details className="text-sm">
            <summary className="cursor-pointer text-primary">{t('runner.card')}</summary>
            <pre className="mt-2 whitespace-pre-wrap rounded border border-rule bg-surface p-3 font-sans">{opened.modelCard}</pre>
          </details>
        )}
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="runner-try-title" className="lab-card space-y-3 p-4">
          <h2 id="runner-try-title" className="font-semibold">
            {t('runner.tryTitle')}
          </h2>
          <TryPanel opened={opened} onOutput={onOutput} />
        </section>
        <div className="space-y-6">
          <section aria-live="polite" className="lab-card p-4">
            <RunnerResult output={output} />
          </section>
          <SerialConnect output={output} />
        </div>
      </div>
      {classes.length > 0 && <AgentPanel classes={classes} output={output} />}
    </div>
  );
}
