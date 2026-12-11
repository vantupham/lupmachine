import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Presentation } from './icons';
import { PresentationBar } from './PresentationBar';
import { presentationScale, usePresentationStore } from './presentation-store';
import { useAutoCollapse } from './use-auto-collapse';

/** Nút icon trên thanh đầu trang để vào chế độ trình chiếu. */
export function PresentationToggle() {
  const { t } = useTranslation();
  const enter = usePresentationStore((s) => s.enter);
  return (
    <button
      type="button"
      onClick={enter}
      aria-label={t('presentation.enter')}
      title={`${t('presentation.enter')}: ${t('presentation.enterHint')}`}
      className="btn btn-ghost px-2 py-1.5 text-sm sm:px-2.5"
    >
      <Presentation />
    </button>
  );
}

/** Phím tắt không chạy khi đang gõ chữ (ô nhập, ô soạn thảo, ô chọn). */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Bỏ qua có chủ đích: trình duyệt có thể chặn toàn màn hình (ví dụ khi nhúng trong khung);
    // trình chiếu vẫn dùng bình thường, chỉ không phủ kín màn hình.
  }
}

/** Gắn một lần trong khung trang: áp dụng cỡ chữ, phím tắt, thanh điều khiển và con trỏ laser. */
export function PresentationController() {
  const isOn = usePresentationStore((s) => s.isOn);
  return isOn ? <PresentationSession /> : null;
}

/** Một lần trình chiếu: mỗi lần bật là thanh điều khiển mở lại từ đầu rồi mới tự thu gọn. */
function PresentationSession() {
  const { isLaserOn, scaleIndex, exit, toggleLaser, bigger, smaller } = usePresentationStore();
  const scale = presentationScale(scaleIndex);
  const exitButton = useRef<HTMLButtonElement>(null);
  const collapse = useAutoCollapse();
  const { wake } = collapse;

  useEffect(() => {
    const root = document.documentElement;
    const previousFontSize = root.style.fontSize;
    root.dataset.presentation = 'on';
    root.style.fontSize = `${scale * 100}%`;
    return () => {
      delete root.dataset.presentation;
      root.style.fontSize = previousFontSize;
    };
  }, [scale]);

  // Thanh điều hướng bị ẩn khi trình chiếu: đưa con trỏ bàn phím tới nút Thoát, thoát thì trả về chỗ cũ.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    exitButton.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Bỏ qua khi: có phím bổ trợ, đang gõ chữ, bộ gõ tiếng Việt đang ghép chữ, hoặc giữ phím (lặp).
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.repeat || isTyping(event.target)) return;
      const actions: Record<string, () => void> = {
        Escape: () => {
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
          exit();
        },
        l: toggleLaser,
        L: toggleLaser,
        f: () => void toggleFullscreen(),
        F: () => void toggleFullscreen(),
        '+': bigger,
        '=': bigger,
        '-': smaller,
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      action();
      // Dùng phím tắt thì mở thanh một lúc để thấy kết quả (cỡ chữ mới, laser bật / tắt).
      if (event.key !== 'Escape') wake();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exit, toggleLaser, bigger, smaller, wake]);

  return (
    <>
      <PresentationBar
        scale={scale}
        isLaserOn={isLaserOn}
        collapse={collapse}
        exitRef={exitButton}
        onSmaller={smaller}
        onBigger={bigger}
        onLaser={toggleLaser}
        onFullscreen={() => void toggleFullscreen()}
        onExit={exit}
      />
      {isLaserOn && <LaserPointer />}
    </>
  );
}

/** Chấm đỏ phát sáng đi theo chuột; di chuyển bằng transform (không vẽ lại React mỗi lần chuột động). */
function LaserPointer() {
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const onMove = (event: PointerEvent) => {
      const el = dot.current;
      if (!el) return;
      // Chỉ ẩn con trỏ chuột khi chấm laser đã hiện (trước đó vẫn thấy con trỏ thường).
      root.dataset.laser = 'on';
      // Trên thanh điều khiển dùng con trỏ chuột thường để bấm nút, không vẽ chấm laser chồng lên.
      const isOverBar = event.target instanceof Element && event.target.closest('[data-presentation-bar]') !== null;
      el.style.opacity = isOverBar ? '0' : '1';
      el.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      delete root.dataset.laser;
    };
  }, []);

  return <div ref={dot} aria-hidden="true" data-testid="laser-pointer" className="laser-pointer" />;
}
