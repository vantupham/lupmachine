import { useState, type ReactNode } from 'react';
import { useModeStore } from '@/ui/mode-store';
import { ChevronDown, ChevronRight } from '@/ui/icons';

interface ModePanelProps {
  readonly title: string;
  readonly testId: string;
  readonly children: ReactNode;
}

/** Khung bấm để mở / thu gọn: mở sẵn ở chế độ Khám phá, thu gọn ở chế độ Chuyên sâu. Chỉ dựng nội dung khi mở. */
export function ModePanel(props: ModePanelProps) {
  const mode = useModeStore((s) => s.mode);
  return <Panel key={mode} defaultOpen={mode === 'explore'} {...props} />;
}

function Panel({ defaultOpen, title, testId, children }: ModePanelProps & { readonly defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="lab-card space-y-3 p-4" data-testid={testId}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 text-left text-lg font-semibold">
        {open ? <ChevronDown /> : <ChevronRight />}
        {title}
      </button>
      {open && children}
    </div>
  );
}
