import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ModePanel } from './ModePanel';
import { VectorPrimer } from './VectorPrimer';

interface VectorWalkthroughProps {
  /** Một câu nói mẫu này đi qua những chặng nào. */
  readonly lead: string;
  readonly children: ReactNode;
}

/** Khung "Xem vector từng bước" đặt đầu Bước 3: mở sẵn ở chế độ Khám phá, thu gọn ở chế độ Chuyên sâu. */
export function VectorWalkthrough({ lead, children }: VectorWalkthroughProps) {
  const { t } = useTranslation();
  return (
    <ModePanel title={t('vectorSteps.title')} testId="vector-walkthrough">
      <p className="max-w-3xl text-sm text-muted">{lead}</p>
      <VectorPrimer />
      {children}
    </ModePanel>
  );
}
