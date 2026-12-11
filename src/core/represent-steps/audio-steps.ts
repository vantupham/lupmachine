/**
 * Một đoạn âm thanh đi qua các chặng biểu diễn, với đúng các con số mô hình nhận:
 * mẫu âm thanh của một khung → phổ tần số → 40 dải mel (dB) → trung bình theo 4 đoạn → duỗi thành 160 ô.
 */
import { AUDIO, melBandCenters, poolFeatures, segmentBounds } from '@/core/audio/features';
import { framePower, hannWindow, powerToDb } from '@/core/audio/spectral';
import type { VectorCell } from './vector-cell';

/** Số mẫu đầu tiên của khung được hiện ra bằng số. */
export const SHOWN_SAMPLES = 12;

const WINDOW = hannWindow(AUDIO.winLength, AUDIO.nFft);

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

export interface AudioVectorSteps {
  readonly frame: number;
  readonly frameStartMs: number;
  /** Vài mẫu đầu của khung, giá trị từ −1 đến 1. */
  readonly samples: readonly number[];
  readonly spectrum: Float64Array;
  readonly peakHz: number;
  readonly peakDb: number;
  /** 40 dải mel của khung đang xem (dB); source là chỉ số dải. */
  readonly melColumn: readonly VectorCell[];
  readonly bandCenters: readonly number[];
  readonly pooling: AudioPooling;
  /** 160 ô theo thứ tự đoạn × 40 + dải; source là vị trí ô. */
  readonly cells: readonly VectorCell[];
}

/** Đoạn thời gian chứa khung `frame`. */
export function segmentOf(frame: number, bounds: readonly number[] = segmentBounds()): number {
  const s = bounds.findIndex((b, i) => i > 0 && frame < b) - 1;
  return s < 0 ? bounds.length - 2 : s;
}

/** `db` là ảnh phổ mel theo dB (db[dải][khung]) của chính `clip`. */
export function audioVectorSteps(clip: Float32Array, db: readonly Float64Array[], frame: number, band: number): AudioVectorSteps {
  const start = frame * AUDIO.hopLength;
  const spectrum = framePower(clip, frame, WINDOW, AUDIO.hopLength);
  let peak = 1;
  for (let k = 1; k < spectrum.length; k++) if ((spectrum[k] as number) > (spectrum[peak] as number)) peak = k;
  const centers = melBandCenters();
  const bounds = segmentBounds(db[0]?.length ?? 0);
  const segment = segmentOf(frame, bounds);
  const from = bounds[segment] as number;
  const to = bounds[segment + 1] as number;
  const pooled = poolFeatures(db);
  const cell = segment * db.length + band;
  return {
    frame,
    frameStartMs: (start / AUDIO.sampleRate) * 1000,
    samples: Array.from(clip.subarray(start, start + SHOWN_SAMPLES)),
    spectrum,
    peakHz: (peak * AUDIO.sampleRate) / AUDIO.nFft,
    peakDb: powerToDb(spectrum[peak] as number),
    melColumn: db.map((row, m) => ({ value: row[frame] as number, label: `${Math.round(centers[m] ?? 0)} Hz`, source: m })),
    bandCenters: centers,
    pooling: { segment, band, from, to, values: Array.from(db[band]!.subarray(from, to)), mean: pooled[cell] as number, cell },
    cells: Array.from(pooled, (value, i) => ({ value, source: i })),
  };
}
