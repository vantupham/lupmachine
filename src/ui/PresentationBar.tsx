import { useEffect, useState, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Maximize, Minimize, Pointer, Presentation, X, ZoomIn, ZoomOut } from './icons';
import type { AutoCollapse } from './use-auto-collapse';

/** Trình duyệt đang ở toàn màn hình hay không (thoát bằng phím của trình duyệt cũng cập nhật). */
function useIsFullscreen(): boolean {
  const [isFullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  return isFullscreen;
}

interface BarButtonProps {
  readonly label: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
  readonly isPressed?: boolean;
  readonly tone?: 'default' | 'laser' | 'exit';
  readonly tooltipAlign?: 'center' | 'end';
  readonly buttonRef?: Ref<HTMLButtonElement>;
}

const TONES = {
  default: 'hover:bg-paper/15',
  laser: 'hover:bg-paper/15 aria-pressed:bg-[#ff2d2d] aria-pressed:text-white aria-pressed:shadow-[0_0_12px_2px_rgb(255_45_45/0.6)]',
  exit: 'hover:bg-[#ff2d2d] hover:text-white',
} as const;

/** Nút chỉ có icon, cỡ cố định theo px (không phóng to theo cỡ chữ trình chiếu); chú thích hiện ngay khi rê chuột. */
function BarButton({ label, onClick, children, isPressed, tone = 'default', tooltipAlign = 'center', buttonRef }: BarButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={isPressed}
      className={`group relative grid size-[36px] shrink-0 place-items-center rounded-full text-[18px] transition-colors ${TONES[tone]}`}
    >
      {children}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-full mt-2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[12px] font-medium leading-tight text-paper opacity-0 shadow-lg ring-1 ring-paper/20 transition-opacity delay-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${
          tooltipAlign === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        }`}
      >
        {label}
      </span>
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-[20px] w-px shrink-0 bg-paper/20" />;
}

interface PresentationBarProps {
  readonly scale: number;
  readonly isLaserOn: boolean;
  readonly collapse: AutoCollapse;
  readonly exitRef: Ref<HTMLButtonElement>;
  readonly onSmaller: () => void;
  readonly onBigger: () => void;
  readonly onLaser: () => void;
  readonly onFullscreen: () => void;
  readonly onExit: () => void;
}

/**
 * Thanh điều khiển trình chiếu nổi ở góc trên phải: viên thuốc tối, toàn icon, cỡ cố định.
 * Không dùng một lúc thì thu lại còn nút tròn mờ; rê chuột, chạm hoặc Tab vào là mở lại.
 */
export function PresentationBar({ scale, isLaserOn, collapse, exitRef, onSmaller, onBigger, onLaser, onFullscreen, onExit }: PresentationBarProps) {
  const { t } = useTranslation();
  const isFullscreen = useIsFullscreen();
  const { isExpanded, toggle, handlers } = collapse;

  return (
    <div
      role="group"
      aria-label={t('presentation.bar')}
      data-presentation-bar
      data-expanded={isExpanded}
      {...handlers}
      className={`fixed right-3 top-3 z-50 flex items-center rounded-full bg-ink/90 p-[4px] text-paper shadow-[0_8px_24px_rgb(0_0_0/0.25)] ring-1 ring-paper/10 backdrop-blur-md transition-opacity duration-300 print:hidden ${
        isExpanded ? 'opacity-100' : 'opacity-45 hover:opacity-100'
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isExpanded}
        aria-label={t(isExpanded ? 'presentation.collapse' : 'presentation.expand')}
        title={t(isExpanded ? 'presentation.collapse' : 'presentation.expand')}
        className="relative grid size-[36px] shrink-0 place-items-center rounded-full text-[18px] transition-colors hover:bg-paper/15"
      >
        <Presentation />
        {isLaserOn && !isExpanded && (
          <span aria-hidden="true" data-testid="laser-on-dot" className="absolute right-[6px] top-[6px] size-[7px] rounded-full bg-[#ff2d2d] shadow-[0_0_6px_1px_rgb(255_45_45/0.8)]" />
        )}
      </button>

      <div
        inert={!isExpanded}
        data-testid="presentation-controls"
        className={`grid transition-[grid-template-columns,opacity] duration-300 ease-out motion-reduce:transition-none ${
          isExpanded ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center overflow-x-clip">
          <Divider />
          <BarButton label={t('presentation.smaller')} onClick={onSmaller}>
            <ZoomOut />
          </BarButton>
          <span className="w-[46px] shrink-0 text-center font-mono text-[13px] tabular-nums" data-testid="presentation-scale" aria-live="polite">
            {t('presentation.size', { percent: Math.round(scale * 100) })}
          </span>
          <BarButton label={t('presentation.bigger')} onClick={onBigger}>
            <ZoomIn />
          </BarButton>
          <Divider />
          <BarButton label={t('presentation.laser')} onClick={onLaser} isPressed={isLaserOn} tone="laser">
            <Pointer />
          </BarButton>
          <BarButton label={t('presentation.fullscreen')} onClick={onFullscreen} isPressed={isFullscreen}>
            {isFullscreen ? <Minimize /> : <Maximize />}
          </BarButton>
          <Divider />
          <BarButton label={t('presentation.exit')} onClick={onExit} tone="exit" tooltipAlign="end" buttonRef={exitRef}>
            <X />
          </BarButton>
        </div>
      </div>
    </div>
  );
}
