import { auditImage, type ImageAuditSample } from './image-audit';
import type { AuditReport, CategoryResult } from './types';

/**
 * Ảnh giả lập: 3 lớp × 20 ảnh (5 ảnh Kiểm tra mỗi lớp). Vector: tâm lớp + nhiễu (như vector MobileNet của
 * ảnh thật, xem số đo trong image-audit.ts); dấu vân tay ngẫu nhiên (hai ảnh khác nhau cách nhau ~128 bit).
 * Ngưỡng của bộ phân tích đã đo trên flowers-3 và beans-3 thật: cả hai đều "Sẵn sàng".
 */
const NAMES = ['cúc', 'hồng', 'hướng dương'];
const DIM = 64;

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function images(seed = 1): ImageAuditSample[] {
  const random = rng(seed);
  const centers = NAMES.map(() => Array.from({ length: DIM }, () => random() * 2));
  return NAMES.flatMap((label, k) =>
    Array.from({ length: 20 }, (_, i): ImageAuditSample => ({
      id: `${k}-${i}`,
      label,
      source: 'dataset',
      split: i % 4 === 0 ? 'test' : 'train',
      measures: { hash: Array.from({ length: 256 }, () => (random() < 0.5 ? 1 : 0)), contrast: 20 + random() * 20, brightness: 80 + random() * 80, border: 80 + random() * 80 },
      vector: (centers[k] as number[]).map((c) => Math.max(0, c + (random() - 0.5) * 1.5)),
    })),
  );
}

const audit = (samples: readonly ImageAuditSample[], classNames = NAMES): AuditReport => auditImage({ samples, classNames });
const category = (report: AuditReport, name: CategoryResult['category']) => report.categories.find((c) => c.category === name) as CategoryResult;
const codes = (report: AuditReport) => report.categories.flatMap((c) => c.findings.map((f) => f.code));
const copyOf = (s: ImageAuditSample, id: string, change: Partial<ImageAuditSample> = {}): ImageAuditSample => ({ ...s, id, ...change });

describe('auditImage on clean images', () => {
  test.each([1, 2, 3, 4, 5])('three well-separated classes are "ready" with nothing to look at (seed %i)', (seed) => {
    const report = audit(images(seed));
    expect(codes(report)).toEqual([]);
    expect(report.verdict).toBe('ready');
    expect(report.measured).toBe(8);
  });
});

describe('auditImage catches planted errors', () => {
  test('flat, too dark and burnt-out images', () => {
    const list = images().map((s, i) => {
      if (!s.measures) return s;
      if (i === 1) return { ...s, measures: { ...s.measures, contrast: 2 } };
      if (i === 2) return { ...s, measures: { ...s.measures, brightness: 12 } };
      if (i === 3) return { ...s, measures: { ...s.measures, brightness: 250 } };
      return s;
    });
    expect(category(audit(list), 'noise').findings.map((f) => [f.code, f.params.count])).toEqual([
      ['flat-images', 1],
      ['dark-images', 1],
      ['bright-images', 1],
    ]);
  });

  test('training photos copied into the Test set: a leak (error), shown as Training → Test pairs', () => {
    const list = images();
    const train = list.filter((s) => s.split === 'train');
    const copies = train.slice(0, 6).map((s) => copyOf(s, `${s.id}-copy`, { split: 'test' }));
    const leak = category(audit([...list, ...copies]), 'leak');
    expect(leak).toMatchObject({ status: 'error', findings: [{ code: 'duplicate-images-across', params: { count: 6, test: 21 } }] });
    expect(leak.findings[0]?.evidence[0]).toEqual({ kind: 'pair', a: train[0]?.id, b: `${train[0]?.id}-copy` });
  });

  test('two Test copies of one Training photo: both count as a leak, even though they also repeat each other', () => {
    const list = images();
    const original = list.find((s) => s.split === 'train') as ImageAuditSample;
    // ảnh Kiểm tra đứng trước: cặp (Kiểm tra, Kiểm tra) được so trước cặp (Kiểm tra, Huấn luyện)
    const copies = ['t1', 't2'].map((id) => copyOf(original, id, { split: 'test' }));
    const leak = category(audit([...copies, ...list]), 'leak');
    expect(leak.findings[0]?.params.count).toBe(2);
  });

  test('the same photo twice in one set, and the same photo in two classes', () => {
    const list = images();
    const first = list[1] as ImageAuditSample;
    const report = audit([...list, copyOf(first, 'again'), copyOf(first, 'other-class', { label: 'hồng' })]);
    expect(category(report, 'noise').findings.map((f) => f.code)).toContain('repeated-images');
    expect(category(report, 'label').findings).toContainEqual(expect.objectContaining({ code: 'conflict-images', severity: 'error' }));
  });

  test('Test photos taken somewhere else: the machine tells the two sets apart', () => {
    const list = images().map((s) => (s.split === 'test' && s.vector ? { ...s, vector: Array.from(s.vector, (v, j) => v + (j < 16 ? 3 : 0)) } : s));
    expect(category(audit(list), 'shift').findings[0]).toMatchObject({ code: 'split-differs' });
  });

  test('a bright background in one class and a dark one in the other: the background gives the class away', () => {
    const list = images()
      .filter((s) => s.label !== 'hướng dương')
      .map((s) => (s.measures ? { ...s, measures: { ...s.measures, border: s.label === 'cúc' ? 220 + (s.measures.border % 10) : 30 + (s.measures.border % 10) } } : s));
    expect(category(audit(list, ['cúc', 'hồng']), 'shortcut').findings[0]).toMatchObject({ code: 'background-predicts' });
  });

  test('too few Test images: the two sets are not compared', () => {
    const list = images().map((s, i) => (s.split === 'test' && i % 2 === 0 ? { ...s, split: 'train' as const } : s));
    expect(category(audit(list), 'shift')).toMatchObject({ status: 'na', skip: { reason: 'few-test', params: { minimum: 10 } } });
  });

  test('vectors not extracted yet: only the pixel checks run', () => {
    const list = images().map((s) => ({ ...s, vector: null }));
    const report = audit(list);
    expect(category(report, 'label')).toMatchObject({ status: 'na', skip: { reason: 'not-prepared' } });
    expect(category(report, 'leak')).toMatchObject({ status: 'na' });
    expect(category(report, 'noise').status).toBe('ok');
  });
});
