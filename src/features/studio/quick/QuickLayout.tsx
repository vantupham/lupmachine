import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, Users } from '@/ui/icons';
import { useModeStore } from '@/ui/mode-store';
import { FlowOverlay } from './FlowOverlay';
import { FlowPhaseContext, type FlowPhase } from './flow-phase';

interface QuickLayoutProps {
  /** Tiêu đề 3 cột: thu dữ liệu, cho máy học, xem thử. */
  readonly columns: readonly [data: string, train: string, preview: string];
  readonly lead: string;
  readonly children: readonly [data: ReactNode, train: ReactNode, preview: ReactNode];
}

/**
 * Khung "Dạy máy trong 3 bước" dùng chung cho các Studio: cả quy trình trên một màn hình
 * (thu dữ liệu → học → thử), dùng chung mô hình với các bước chi tiết bên dưới.
 * Đường cong nối các cột cho thấy dữ liệu đi từ cột 1 sang cột 2 rồi sang cột 3.
 */
export function QuickLayout({ columns, lead, children }: QuickLayoutProps) {
  const { t } = useTranslation();
  const gridRef = useRef<HTMLDivElement>(null);
  /** Cột 2 báo lên qua FlowPhaseContext. */
  const [phase, setPhase] = useState<FlowPhase>('idle');
  const isYoung = useModeStore((s) => s.isYoung);
  return (
    <section aria-labelledby="quick-title" className="space-y-4">
      <div>
        <h2 id="quick-title" className="font-display text-2xl font-bold">{t('project.quick.title')}</h2>
        <p className="max-w-3xl text-sm text-muted">{lead}</p>
      </div>
      {isYoung && (
        <p className="flex max-w-3xl items-start gap-2 rounded border-l-4 border-accent bg-surface p-3 text-base" data-testid="adult-note">
          <Users className="mt-1 shrink-0" />
          <span>{t('project.quick.young.adultNote')}</span>
        </p>
      )}
      <FlowPhaseContext.Provider value={setPhase}>
        <div ref={gridRef} className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr_1fr] lg:items-center lg:gap-12">
          {columns.map((title, i) => (
            <div key={title} data-flow-card="" className="lab-card relative h-fit space-y-3 p-4">
              {i > 0 && (
                // Màn hình hẹp xếp dọc: mũi tên giữa hai thẻ thay cho đường cong.
                <span aria-hidden="true" className="absolute -top-5 left-1/2 -translate-x-1/2 text-muted lg:hidden">
                  <ArrowDown />
                </span>
              )}
              <h3 className="font-display text-lg font-bold">{title}</h3>
              {children[i]}
            </div>
          ))}
          <FlowOverlay containerRef={gridRef} phase={phase} />
        </div>
      </FlowPhaseContext.Provider>
    </section>
  );
}
