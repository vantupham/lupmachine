import { audioFeatures } from '@/core/audio/features';
import { soundDataset } from '@/core/audio/synthetic-sounds';
import { prepareVectors } from '@/core/ml/vector-classifier';
import { auditAudio, type AudioAuditClip } from './audio-audit';
import type { AuditReport, CategoryResult } from './types';

const KINDS = ['bell', 'whistle', 'drum'];

function sampleClips(): AudioAuditClip[] {
  return soundDataset(1).map((s, i) => ({ id: `c${i}`, label: s.kind, source: 'dataset', samples: s.signal }));
}

function audit(clips: readonly AudioAuditClip[], seed = 1, classNames = KINDS): AuditReport {
  const used = classNames.filter((n) => clips.some((c) => c.label === n));
  const prepared = prepareVectors(clips.map((c) => ({ id: c.id, label: used.indexOf(c.label), features: audioFeatures(c.samples) })), used, { testRatio: 0.2, seed });
  return auditAudio({ clips, classNames, data: prepared.ok ? prepared.data : null });
}

const category = (report: AuditReport, name: CategoryResult['category']) => report.categories.find((c) => c.category === name) as CategoryResult;
const codes = (report: AuditReport) => report.categories.flatMap((c) => c.findings.map((f) => f.code));

/** Một bản sao với tiếng ồn rất nhỏ (thu lại gần như y hệt). */
function nearCopy(clip: AudioAuditClip, id: string): AudioAuditClip {
  return { ...clip, id, samples: clip.samples.map((v, i) => v + (((i * 7919) % 101) / 101 - 0.5) * 0.004) };
}

describe('auditAudio on the sample sounds', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('bell / whistle / drum is "ready" with nothing to look at (seed %i)', (seed) => {
    const report = audit(sampleClips(), seed);
    expect(report.verdict).toBe('ready');
    expect(codes(report)).toEqual([]);
    expect(report.measured).toBe(8);
  });
});

describe('auditAudio catches planted errors', () => {
  test('clips with the wrong label: every suspect really was relabelled', () => {
    // 8 đoạn (mỗi đoạn thứ 6) bị gắn sang lớp kế tiếp; láng giềng giáp ranh không đồng thuận nên chỉ bắt được những đoạn rõ ràng
    const flipped = new Set(Array.from({ length: 8 }, (_, i) => `c${i * 6}`));
    const clips = sampleClips().map((c) => (flipped.has(c.id) ? { ...c, label: KINDS[(KINDS.indexOf(c.label) + 1) % 3] as string } : c));
    const label = category(audit(clips), 'label');
    expect(label.findings[0]?.code).toBe('label-suspects');
    const ids = label.findings[0]?.evidence.map((e) => (e.kind === 'sample' ? e.id : '')) ?? [];
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => flipped.has(id))).toBe(true);
  });

  test('silent and clipped recordings', () => {
    const clips = sampleClips();
    const silent = Array.from({ length: 4 }, (_, i): AudioAuditClip => ({ id: `s${i}`, label: 'bell', source: 'microphone', samples: new Float32Array(16_000).fill(0.001) }));
    const loud = clips.slice(16, 18).map((c, i): AudioAuditClip => ({ ...c, id: `l${i}`, samples: c.samples.map((v) => Math.max(-1, Math.min(1, v * 50))) }));
    const noise = category(audit([...clips, ...silent, ...loud]), 'noise');
    expect(noise.findings.map((f) => f.code)).toEqual(expect.arrayContaining(['silent-clips', 'clipped-clips']));
    expect(noise.findings.find((f) => f.code === 'silent-clips')).toMatchObject({ severity: 'warn', params: { count: 4 } });
  });

  test('copied clips: repeated in one split, and a leak (error) across the splits', () => {
    const clips = sampleClips();
    const report = audit([...clips, ...clips.map((c) => ({ ...c, id: `${c.id}-copy` }))]);
    expect(codes(report)).toContain('repeated-samples');
    expect(category(report, 'leak')).toMatchObject({ status: 'error', findings: [{ code: 'duplicate-across' }] });
  });

  test('re-recorded almost identical clips are near copies across the splits', () => {
    const clips = sampleClips();
    const report = audit([...clips, ...clips.map((c) => nearCopy(c, `${c.id}-again`))]);
    expect(category(report, 'leak').findings.map((f) => f.code)).toContain('near-copy-across');
    expect(category(report, 'leak').status).toBe('error');
  });

  test('every bell from the microphone, every whistle from the sample set: the source gives the class away', () => {
    const clips = sampleClips()
      .filter((c) => c.label !== 'drum')
      .map((c) => (c.label === 'bell' ? { ...c, source: 'microphone' } : c));
    expect(category(audit(clips, 1, ['bell', 'whistle']), 'shortcut').findings[0]).toMatchObject({ code: 'source-predicts', params: { percent: 100 } });
  });

  test('all bells recorded much quieter: loudness gives the class away', () => {
    const clips = sampleClips()
      .filter((c) => c.label !== 'drum')
      .map((c) => (c.label === 'bell' ? { ...c, samples: c.samples.map((v) => v * 0.05) } : c));
    expect(codes(audit(clips, 1, ['bell', 'whistle']))).toContain('loudness-predicts');
  });

  test('a small project is not judged on loudness (a few clips per bin would always look predictive)', () => {
    const clips = sampleClips()
      .filter((c) => c.label !== 'drum' && Number(c.id.slice(1)) % 16 < 6)
      .map((c) => (c.label === 'bell' ? { ...c, samples: c.samples.map((v) => v * 0.05) } : c));
    expect(clips).toHaveLength(12);
    expect(codes(audit(clips, 1, ['bell', 'whistle']))).not.toContain('loudness-predicts');
  });

  test('a class recorded in two very different rooms drifts over time', () => {
    // nửa sau mỗi lớp có tiếng ù tần số thấp lớn (đổi phòng, bật quạt)
    const clips = sampleClips().map((c, i) => (i % 16 >= 8 ? { ...c, samples: c.samples.map((v, t) => v + 0.1 * Math.sin((2 * Math.PI * 400 * t) / 16_000)) } : c));
    expect(category(audit(clips), 'shift').findings[0]).toMatchObject({ code: 'drift-over-time' });
  });

  test('an empty class and too few clips: only the record checks run', () => {
    const clips = sampleClips().slice(0, 4);
    const report = audit(clips);
    expect(codes(report)).toEqual(expect.arrayContaining(['small-data', 'few-per-class']));
    expect(category(report, 'label')).toMatchObject({ status: 'na', skip: { reason: 'not-prepared' } });
    expect(report.verdict).toBe('fix-soon');
  });
});
