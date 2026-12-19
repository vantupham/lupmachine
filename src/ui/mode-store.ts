import { useEffect } from 'react';
import { create } from 'zustand';
import { safeStorage } from './safe-storage';

export type LearningMode = 'explore' | 'expert';
/** Mức hiển thị trên công tắc: Lớp nhỏ là Khám phá, bớt thêm con số và luôn nhắc học cùng người lớn. */
export type LearningLevel = 'young' | LearningMode;
const STORAGE_KEY = 'lup.mode';

function readLevel(): LearningLevel {
  const stored = safeStorage.get(STORAGE_KEY);
  return stored === 'expert' || stored === 'young' ? stored : 'explore';
}

interface ModeState {
  /** Nội dung đổi theo chế độ: Lớp nhỏ dùng nội dung Khám phá. */
  readonly mode: LearningMode;
  /** Lớp nhỏ (lớp 1–2): thay phần trăm bằng sao và lời, nhắc học cùng người lớn. */
  readonly isYoung: boolean;
  setMode: (mode: LearningMode) => void;
  setLevel: (level: LearningLevel) => void;
}

const initialLevel = readLevel();

/** Chế độ học: Lớp nhỏ, Khám phá (trực quan) hoặc Chuyên sâu (số liệu thật, công thức). */
export const useModeStore = create<ModeState>()((set) => ({
  mode: initialLevel === 'expert' ? 'expert' : 'explore',
  isYoung: initialLevel === 'young',
  setMode: (mode) => {
    safeStorage.set(STORAGE_KEY, mode);
    set({ mode, isYoung: false });
  },
  setLevel: (level) => {
    safeStorage.set(STORAGE_KEY, level);
    set({ mode: level === 'expert' ? 'expert' : 'explore', isYoung: level === 'young' });
  },
}));

interface ModeSwitchState {
  /** Số trang đang hiển thị có nội dung đổi theo chế độ học. */
  readonly users: number;
  register: () => () => void;
}

/** Công tắc chế độ học chỉ hiện khi trang đang xem thật sự đổi nội dung theo chế độ. */
export const useModeSwitchStore = create<ModeSwitchState>()((set) => ({
  users: 0,
  register: () => {
    set((s) => ({ users: s.users + 1 }));
    return () => set((s) => ({ users: s.users - 1 }));
  },
}));

/** Gọi ở trang có nội dung Khám phá / Chuyên sâu khác nhau để thanh điều hướng hiện công tắc. */
export function useModeSwitch(): void {
  const register = useModeSwitchStore((s) => s.register);
  useEffect(() => register(), [register]);
}
