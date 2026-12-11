/**
 * Một đoạn âm thanh đi qua các chặng biểu diễn, với đúng các con số mô hình nhận:
 * mẫu âm thanh của một khung → phổ tần số → 40 dải mel (dB) → trung bình theo 4 đoạn → duỗi thành 160 ô.
 */
import { AUDIO, melBandCenters, poolFeatures, segmentBounds } from '@/core/audio/features';
import { framePower, hannWindow, powerToDb } from '@/core/audio/spectral';
import type { VectorCell } from './vector-cell';

/** Số mẫu đầu tiên của cửa sổ được hiện ra bằng số. */
export const SHOWN_SAMPLES = 12;

const WINDOW = hannWindow(AUDIO.winLength, AUDIO.nFft);
/** Cửa sổ Hann dài winLength nằm giữa khung nFft mẫu: các mẫu trước nó bị nhân với 0. */
export const WINDOW_OFFSET = Math.floor((AUDIO.nFft - AUDIO.winLength) / 2);

let cachedCenters: readonly number[] | null = null;
function bandCenters(): readonly number[] {
  cachedCenters ??= melBandCenters();
  return cachedCenters;
}

/** Phần không đổi theo khung đang xem: tính một lần cho mỗi đoạn âm thanh. */
export interface AudioVectorBase {
  readonly bounds: readonly number[];
  readonly bandCenters: readonly number[];
  readonly pooled: Float32Array;
  /** 160 ô theo thứ tự đoạn × 40 + dải; source là vị trí ô. */
  readonly cells: readonly VectorCell[];
}

export function audioVectorBase(db: readonly Float64Array[]): AudioVectorBase {
  const pooled = poolFeatures(db);
  return { bounds: segmentBounds(db[0]?.length ?? 0), bandCenters: bandCenters(), pooled, cells: Array.from(pooled, (value, i) => ({ value, source: i })) };
}

export interface AudioPooling {
  readonly segment: number;
  readonly band: number;
  /** Các khung [from, to) thuộc đoạn. */
  readonly from: number;
  readonly to: number;
  /** Giá trị dB của dải `band` ở từng khung trong đoạn. */
  readonly values: readonly number[];
  readonly mean: number;
  /** Vị trí ô trong vector (bắt đầu từ 0): đoạn × 40 + dải. */
  readonly cell: number;
}

export interface AudioFrameSteps {
  readonly frame: number;
  readonly frameStartMs: number;
  /** Mẫu đầu tiên của cửa sổ (vị trí trong đoạn âm thanh). */
  readonly windowStart: number;
  /** Vài mẫu đầu của cửa sổ, giá trị từ −1 đến 1. */
  readonly samples: readonly number[];
  readonly spectrum: Float64Array;
  readonly peakHz: number;
  readonly peakDb: number;
  /** 40 dải mel của khung đang xem (dB); source là chỉ số dải. */
  readonly melColumn: readonly VectorCell[];
  readonly pooling: AudioPooling;
}

/** Đoạn thời gian chứa khung `frame`. */
export function segmentOf(frame: number, bounds: readonly number[] = segmentBounds()): number {
  const s = bounds.findIndex((b, i) => i > 0 && frame < b) - 1;
  return s < 0 ? bounds.length - 2 : s;
}

/** `db` là ảnh phổ mel theo dB (db[dải][khung]) của chính `clip`; `base` = audioVectorBase(db). */
export function audioFrameSteps(clip: Float32Array, db: readonly Float64Array[], base: AudioVectorBase, frame: number, band: number): AudioFrameSteps {
  const start = frame * AUDIO.hopLength;
  const windowStart = start + WINDOW_OFFSET;
  const spectrum = framePower(clip, frame, WINDOW, AUDIO.hopLength);
  let peak = 1;
  for (let k = 1; k < spectrum.length; k++) if ((spectrum[k] as number) > (spectrum[peak] as number)) peak = k;
  const segment = segmentOf(frame, base.bounds);
  const from = base.bounds[segment] as number;
  const to = base.bounds[segment + 1] as number;
  const cell = segment * db.length + band;
  return {
    frame,
    frameStartMs: (start / AUDIO.sampleRate) * 1000,
    windowStart,
    samples: Array.from(clip.subarray(windowStart, windowStart + SHOWN_SAMPLES)),
    spectrum,
    peakHz: (peak * AUDIO.sampleRate) / AUDIO.nFft,
    peakDb: powerToDb(spectrum[peak] as number),
    melColumn: db.map((row, m) => ({ value: row[frame] as number, label: `${Math.round(base.bandCenters[m] ?? 0)} Hz`, source: m })),
    pooling: { segment, band, from, to, values: Array.from(db[band]!.subarray(from, to)), mean: base.pooled[cell] as number, cell },
  };
}
