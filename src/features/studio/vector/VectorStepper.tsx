import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from '@/ui/icons';

export interface VectorStage {
  readonly key: string;
  readonly title: string;
  readonly body: ReactNode;
}

interface VectorStepperProps {
  readonly label: string;
  readonly stages: readonly VectorStage[];
  /** Điều khiển từ ngoài (ví dụ bấm một khối trên sơ đồ): chặng đang xem và hàm đổi chặng. */
  readonly index?: number | undefined;
  readonly onIndexChange?: ((index: number) => void) | undefined;
}

const FORM_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

/** Các chặng xem lần lượt bằng nút Trước / Tiếp, chấm tiến độ hoặc phím ← →. */
export function VectorStepper({ label, stages, index: controlled, onIndexChange }: VectorStepperProps) {
  const { t } = useTranslation();
  const [own, setOwn] = useState(0);
  const index = Math.max(0, Math.min(controlled ?? own, stages.length - 1));
  const stage = stages[index];
  if (!stage) return null;
  const go = (i: number) => {
    const next = Math.max(0, Math.min(stages.length - 1, i));
    setOwn(next);
    onIndexChange?.(next);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    // phím đã được phần bên trong dùng (ô điểm ảnh, hàng ô vector…) hoặc đang gõ trong ô nhập: không đổi chặng
    if (e.defaultPrevented || FORM_TAGS.has((e.target as HTMLElement).tagName)) return;
    if (e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
    else return;
    e.preventDefault();
  };

  return (
    <section aria-label={label} onKeyDown={onKeyDown} className="space-y-3" data-testid="vector-stepper">
      <ol className="flex flex-wrap gap-1.5" aria-label={t('vectorSteps.stagesLabel')}>
        {stages.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === index ? 'step' : undefined}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                i === index ? 'border-primary bg-primary text-paper' : i < index ? 'border-primary text-primary' : 'border-rule text-muted'
              }`}
            >
              {i + 1}. {s.title}
            </button>
          </li>
        ))}
      </ol>
      {/* vùng thông báo đứng ngoài phần dựng lại theo chặng, để trình đọc màn hình đọc khi đổi chặng */}
      <p className="sr-only" aria-live="polite">{t('vectorSteps.stageOf', { n: index + 1, total: stages.length })}: {stage.title}</p>
      <div key={stage.key} className="space-y-3 rounded border border-rule bg-surface p-3">
        <h4 className="font-semibold">
          {t('vectorSteps.stageOf', { n: index + 1, total: stages.length })}: {stage.title}
        </h4>
        {stage.body}
      </div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn" onClick={() => go(index - 1)} disabled={index === 0}>
          <ArrowLeft /> {t('vectorSteps.prev')}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => go(index + 1)} disabled={index === stages.length - 1}>
          {t('vectorSteps.next')} <ArrowRight />
        </button>
      </div>
    </section>
  );
}
