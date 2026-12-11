import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';

/** Thời gian không dùng trước khi thanh tự thu gọn. */
export const AUTO_COLLAPSE_MS = 2500;

/** Phím di chuyển con trỏ bàn phím giữa các nút. */
const NAVIGATION_KEYS = new Set(['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

/**
 * Thao tác gần nhất có phải bàn phím không. Không dựa vào :focus-visible vì trình duyệt khác nhau
 * khi con trỏ được đưa tới bằng mã (lúc bật trình chiếu, nút Thoát được focus sẵn).
 */
function useLastInputIsKeyboard() {
  const isKeyboard = useRef(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (NAVIGATION_KEYS.has(event.key)) isKeyboard.current = true;
    };
    const onPointer = () => {
      isKeyboard.current = false;
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, []);
  return isKeyboard;
}

export interface AutoCollapse {
  readonly isExpanded: boolean;
  /** Mở thanh và đếm lại từ đầu (gọi khi dùng phím tắt để thấy kết quả). */
  readonly wake: () => void;
  readonly toggle: () => void;
  readonly handlers: {
    readonly onPointerEnter: () => void;
    readonly onPointerLeave: () => void;
    readonly onFocus: () => void;
    readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
  };
}

/**
 * Thanh mở khi vừa hiện, khi rê chuột vào hoặc khi dùng bàn phím trong thanh; để yên
 * AUTO_COLLAPSE_MS thì thu gọn. Không thu gọn khi chuột đang ở trên thanh hay đang Tab trong thanh.
 */
export function useAutoCollapse(delayMs: number = AUTO_COLLAPSE_MS): AutoCollapse {
  const [isExpanded, setExpanded] = useState(true);
  const isHovered = useRef(false);
  const isFocused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastInputIsKeyboard = useLastInputIsKeyboard();

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!isHovered.current && !isFocused.current) setExpanded(false);
    }, delayMs);
  }, [delayMs]);

  const wake = useCallback(() => {
    setExpanded(true);
    schedule();
  }, [schedule]);

  const toggle = useCallback(() => {
    clearTimeout(timer.current);
    setExpanded((open) => !open);
  }, []);

  useEffect(() => {
    schedule();
    return () => clearTimeout(timer.current);
  }, [schedule]);

  const handlers = {
    onPointerEnter: () => {
      isHovered.current = true;
      clearTimeout(timer.current);
      setExpanded(true);
    },
    onPointerLeave: () => {
      isHovered.current = false;
      schedule();
    },
    onFocus: () => {
      if (!lastInputIsKeyboard.current) return;
      isFocused.current = true;
      clearTimeout(timer.current);
      setExpanded(true);
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      isFocused.current = false;
      schedule();
    },
  };

  return { isExpanded, wake, toggle, handlers };
}
