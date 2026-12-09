/** "Phân tích lỗi" cho dự án âm thanh: đo trên đoạn âm thanh gốc, rồi phần chung trên vector phổ mel. */
import { CLIPPED_PEAK, peakAmplitude, SILENT_PEAK } from '@/core/audio/audio-quality';
import type { VectorData } from '@/core/ml/vector-classifier';
import { finding } from './class-checks';
import type { AuditFinding, AuditReport } from './types';
import { auditVectors, MAX_EVIDENCE, type VectorAuditSample } from './vector-audit';

/** Tỉ lệ đoạn im lặng từ mức này trở lên là lỗi nặng (máy học "im lặng" là một lớp). */
export const SILENT_ERROR_RATIO = 0.3;

export interface AudioAuditClip extends VectorAuditSample {
  readonly samples: Float32Array;
}

export interface AudioAuditInput {
  readonly clips: readonly AudioAuditClip[];
  readonly classNames: readonly string[];
  readonly data: VectorData | null;
}

/** Độ to trung bình (dB, căn trung bình bình phương) của cả đoạn. */
export function loudnessDb(samples: Float32Array): number {
  let sum = 0;
  for (const v of samples) sum += v * v;
  return 10 * Math.log10(sum / Math.max(1, samples.length) + 1e-12);
}

function clipFindings(clips: readonly AudioAuditClip[]): AuditFinding[] {
  const peaks = clips.map((c) => ({ id: c.id, peak: peakAmplitude(c.samples) }));
  const silent = peaks.filter((p) => p.peak < SILENT_PEAK);
  const clipped = peaks.filter((p) => p.peak >= CLIPPED_PEAK);
  const evidence = (list: readonly { id: string }[]) => list.slice(0, MAX_EVIDENCE).map((p) => ({ kind: 'sample' as const, id: p.id }));
  return [
    ...(silent.length > 0 ? [finding('noise', 'silent-clips', { count: silent.length }, evidence(silent), silent.length / clips.length >= SILENT_ERROR_RATIO ? 'error' : 'warn')] : []),
    ...(clipped.length > 0 ? [finding('noise', 'clipped-clips', { count: clipped.length }, evidence(clipped))] : []),
  ];
}

export function auditAudio({ clips, classNames, data }: AudioAuditInput): AuditReport {
  const loudness = new Map(clips.map((c) => [c.id, loudnessDb(c.samples)]));
  return auditVectors({
    samples: clips,
    classNames,
    data,
    recordFindings: clipFindings(clips),
    cues: [{ code: 'loudness', valueOf: (id) => loudness.get(id) ?? null }],
  });
}
