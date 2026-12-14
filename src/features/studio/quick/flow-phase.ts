import { createContext, useContext, useEffect } from 'react';

/**
 * Giai đoạn của dòng dữ liệu giữa 3 cột: chưa đủ dữ liệu (đường mờ, nét đứt), sẵn sàng,
 * đang học (dữ liệu bay từ cột 1 sang cột 2), xong (mô hình bay sang cột 3).
 */
export type FlowPhase = 'blocked' | 'idle' | 'training' | 'done';

export const FlowPhaseContext = createContext<(phase: FlowPhase) => void>(() => undefined);

/** Cột 2 báo giai đoạn hiện tại cho khung chung (khung vẽ đường nối và hiệu ứng bay). */
export function useReportFlowPhase(phase: FlowPhase): void {
  const report = useContext(FlowPhaseContext);
  useEffect(() => report(phase), [report, phase]);
}

interface TrainState {
  readonly isBlocked: boolean;
  readonly isBusy: boolean;
  /** Có mô hình còn khớp dữ liệu hiện tại. */
  readonly hasFreshModel: boolean;
}

export function flowPhaseOf({ isBlocked, isBusy, hasFreshModel }: TrainState): FlowPhase {
  if (isBusy) return 'training';
  if (hasFreshModel) return 'done';
  return isBlocked ? 'blocked' : 'idle';
}
