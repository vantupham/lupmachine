import { AUDIO, audioFeatures, FRAME_COUNT, logMelSpectrogram, segmentBounds } from '@/core/audio/features';
import { audioVectorSteps, SHOWN_SAMPLES, segmentOf } from './audio-steps';

/** Một giây tiếng "o" 1.000 Hz. */
const CLIP = Float32Array.from({ length: AUDIO.clipSamples }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * i) / AUDIO.sampleRate));
const DB = logMelSpectrogram(CLIP);

describe('audioVectorSteps', () => {
  test('khung đang xem: vị trí theo ms, vài mẫu đầu, tần số mạnh nhất', () => {
    const steps = audioVectorSteps(CLIP, DB, 10, 5);

    expect(steps.frameStartMs).toBe(100);
    expect(steps.samples).toHaveLength(SHOWN_SAMPLES);
    expect(steps.samples[0]).toBeCloseTo(CLIP[10 * AUDIO.hopLength]!);
    expect(steps.peakHz).toBe(1000);
  });

  test('cột mel của khung có 40 dải, đúng giá trị dB', () => {
    const steps = audioVectorSteps(CLIP, DB, 10, 5);

    expect(steps.melColumn).toHaveLength(AUDIO.nMels);
    expect(steps.melColumn[7]!.value).toBe(DB[7]![10]);
  });

  test('ô gộp là trung bình của dải trong đoạn chứa khung, đúng vị trí đoạn × 40 + dải', () => {
    const steps = audioVectorSteps(CLIP, DB, 60, 5);
    const { pooling } = steps;

    expect(pooling.segment).toBe(2);
    expect(pooling.cell).toBe(2 * AUDIO.nMels + 5);
    expect(pooling.values).toHaveLength(pooling.to - pooling.from);
    expect(pooling.mean).toBeCloseTo(pooling.values.reduce((a, b) => a + b, 0) / pooling.values.length, 4);
    expect(steps.cells[pooling.cell]!.value).toBe(pooling.mean);
  });

  test('160 ô đúng như mô hình nhận', () => {
    expect(audioVectorSteps(CLIP, DB, 0, 0).cells.map((c) => c.value)).toEqual(Array.from(audioFeatures(CLIP)));
  });
});

describe('segmentOf', () => {
  test('khung đầu, giữa và cuối rơi vào đúng đoạn', () => {
    const bounds = segmentBounds();
    expect(segmentOf(0, bounds)).toBe(0);
    expect(segmentOf(bounds[1]!, bounds)).toBe(1);
    expect(segmentOf(FRAME_COUNT - 1, bounds)).toBe(3);
  });
});
