import type { PoseKind } from '@/core/pose/features';

/** Khung vẽ cho tọa độ đã chuẩn hóa (đơn vị: chiều dài thân / bàn tay). */
const NORMALIZED_VIEW: Record<PoseKind, { x: number; y: number; w: number; h: number }> = {
  body: { x: -2.2, y: -2.8, w: 4.4, h: 5 },
  hand: { x: -2, y: -2.6, w: 4, h: 3.2 },
};
export const VIEW_PX = 400;

export interface NormalizedView {
  /** Đổi tọa độ đã chuẩn hóa sang pixel của khung vẽ. */
  readonly toX: (v: number) => number;
  readonly toY: (v: number) => number;
  readonly width: number;
  readonly height: number;
}

export function normalizedView(kind: PoseKind): NormalizedView {
  const view = NORMALIZED_VIEW[kind];
  const scale = (v: number, origin: number) => ((v - origin) / view.w) * VIEW_PX;
  return { toX: (v) => scale(v, view.x), toY: (v) => scale(v, view.y), width: VIEW_PX, height: scale(view.y + view.h, view.y) };
}
