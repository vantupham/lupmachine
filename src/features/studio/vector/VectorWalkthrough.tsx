import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useModeStore } from '@/ui/mode-store';
import { ChevronDown, ChevronRight } from '@/ui/icons';
import { VectorPrimer } from './VectorPrimer';

interface VectorWalkthroughProps {
  /** Một câu nói mẫu này đi qua những chặng nào. */
  readonly lead: string;
  readonly children: ReactNode;
}

/** Khung "Xem vector từng bước" đặt đầu Bước 3: mở sẵn ở chế độ Khám phá, thu gọn ở chế độ Chuyên sâu. */
export function VectorWalkthrough({ lead, children }: VectorWalkthroughProps) {
  const mode = useModeStore((s) => s.mode);
  return <WalkthroughPanel key={mode} defaultOpen={mode === 'explore'} lead={lead}>{children}</WalkthroughPanel>;
}

function WalkthroughPanel({ defaultOpen, lead, children }: VectorWalkthroughProps & { readonly defaultOpen: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="lab-card space-y-3 p-4" data-testid="vector-walkthrough">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 text-left text-lg font-semibold">
        {open ? <ChevronDown /> : <ChevronRight />}
        {t('vectorSteps.title')}
      </button>
      {open && (
        <>
          <p className="max-w-3xl text-sm text-muted">{lead}</p>
          <VectorPrimer />
          {children}
        </>
      )}
    </div>
  );
}
