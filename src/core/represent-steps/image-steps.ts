/**
 * Một ảnh đi qua các chặng biểu diễn: 224 × 224 × 3 số điểm ảnh → các tầng của MobileNetV2 → 1.280 số,
 * rồi so hai ảnh bằng cách nhân từng ô (cosine).
 */
import type { VectorCell } from './vector-cell';

export interface FunnelStage {
  readonly height: number;
  readonly width: number;
  readonly channels: number;
}

/** Kích thước dữ liệu sau các tầng chính của MobileNetV2 (alpha 1.0), từ ảnh vào tới vector cuối. */
export const MOBILENET_FUNNEL: readonly FunnelStage[] = [
  { height: 224, width: 224, channels: 3 },
  { height: 112, width: 112, channels: 32 },
  { height: 56, width: 56, channels: 24 },
  { height: 28, width: 28, channels: 32 },
  { height: 14, width: 14, channels: 96 },
  { height: 7, width: 7, channels: 320 },
  { height: 7, width: 7, channels: 1280 },
  { height: 1, width: 1, channels: 1280 },
];

export const funnelCount = (s: FunnelStage): number => s.height * s.width * s.channels;

/** Cửa sổ `size` ô liền nhau chứa ô `index`, bắt đầu ở bội số của `size`. */
export function vectorWindow(vector: ArrayLike<number>, index: number, size: number): { readonly start: number; readonly cells: VectorCell[] } {
  const last = Math.max(0, Math.ceil(vector.length / size) - 1);
  const start = Math.min(last, Math.max(0, Math.floor(index / size))) * size;
  const cells: VectorCell[] = [];
  for (let i = start; i < Math.min(vector.length, start + size); i++) cells.push({ value: vector[i] as number, source: i });
  return { start, cells };
}

export interface ProductTerm {
  readonly index: number;
  readonly a: number;
  readonly b: number;
  readonly product: number;
}

export interface CosineSteps {
  /** Vài tích đầu tiên a × b. */
  readonly terms: readonly ProductTerm[];
  readonly dot: number;
  readonly normA: number;
  readonly normB: number;
  readonly cosine: number;
}

export function cosineSteps(a: ArrayLike<number>, b: ArrayLike<number>, shown: number): CosineSteps {
  let dot = 0;
  let sa = 0;
  let sb = 0;
  const terms: ProductTerm[] = [];
  for (let i = 0; i < a.length; i++) {
    const x = a[i] as number;
    const y = b[i] as number;
    dot += x * y;
    sa += x * x;
    sb += y * y;
    if (i < shown) terms.push({ index: i, a: x, b: y, product: x * y });
  }
  const normA = Math.sqrt(sa);
  const normB = Math.sqrt(sb);
  return { terms, dot, normA, normB, cosine: normA > 0 && normB > 0 ? dot / (normA * normB) : 0 };
}
