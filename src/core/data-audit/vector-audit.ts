/**
 * "Phân tích lỗi" cho dữ liệu đã thành vector đặc trưng mà mô hình dùng (âm thanh: phổ mel 160 số;
 * tư thế: khớp đã chuẩn hóa). Phần đo trên vector dùng chung; phần đo trên bản ghi gốc (im lặng, vỡ tiếng,
 * thiếu khớp…) do từng loại tự tính rồi đưa vào `recordFindings`.
 *
 * Mọi khoảng cách đo trên đặc trưng đã chuẩn hóa theo tập Huấn luyện (đúng thứ mô hình thấy).
 */
import type { VectorData } from '@/core/ml/vector-classifier';
import { amountFindings, finding, imbalanceFindings, thinTestFindings } from './class-checks';
import { buildReport } from './report';
import { categoricalFeatureAccuracy, numericFeatureAccuracy } from './shortcut';
import { countLabels, quantile } from './stats';
import { AUDIT_CATEGORIES, type AuditCategory, type AuditEvidence, type AuditFinding, type AuditReport, type AuditSkip } from './types';
import { knnLabelSuspects } from './vector-checks';

export const LABEL_K = 5;
export const LABEL_MIN_AGREE = 5;
/** Ngoại lệ: chỉ đo trong lớp có từ chừng này mẫu. */
export const OUTLIER_MIN_CLASS = 8;
/** Ngoại lệ: khoảng cách tới tâm lớp vượt trung vị quá chừng này lần độ lệch tuyệt đối trung vị (đã đổi ra σ). */
export const OUTLIER_Z = 5;
/** Lớp "một kiểu": độ tản của lớp nhỏ hơn tỉ lệ này so với trung vị độ tản các lớp. */
export const SAMEY_RATIO = 0.35;
/** Dịch chuyển theo thời gian: đo trong lớp có từ chừng này mẫu (nửa đầu so với nửa sau). */
export const SHIFT_MIN_CLASS = 12;
/**
 * Một đặc trưng mà trung bình nửa đầu và nửa sau khác nhau với thống kê t từ mức này (dữ liệu mẫu sạch: tối đa 5,2;
 * thêm tiếng ù ở nửa sau: từ 18)…
 */
export const DRIFT_T = 8;
/** …và chênh lệch lớn so với độ tản (cỡ hiệu ứng), để lớp rất đông không bị báo vì khác biệt vặt. */
export const DRIFT_EFFECT = 1;
/** Một đặc điểm không phải nội dung (độ to, nguồn…) đoán đúng lớp từ tỉ lệ này: tín hiệu giả. */
export const SHORTCUT_ACCURACY = 0.9;
/** …và phải hơn hẳn đoán bừa theo lớp đông nhất. */
export const SHORTCUT_MARGIN = 0.25;
/**
 * Đặc điểm số (độ to, số khớp bị khuất) chỉ chấm khi có từ chừng này mẫu: ít mẫu thì mỗi khoảng chia chỉ có 1–2 mẫu,
 * đoán đúng gần như chắc chắn dù đặc điểm không liên quan (giả lập ngẫu nhiên: 12 mẫu báo nhầm 46–70 %, 30 mẫu ~0 %).
 */
export const MIN_CUE_SAMPLES = 30;
/** Khoảng cách thường gặp giữa hai mẫu: ước lượng trên chừng này mẫu lấy đều. */
export const TYPICAL_DISTANCE_SAMPLES = 400;
/** Hai mẫu coi như y hệt khi khoảng cách nhỏ hơn chừng này (trên đặc trưng đã chuẩn hóa). */
export const SAME_DISTANCE = 1e-6;
/**
 * Gần như chép: khoảng cách tới mẫu Huấn luyện gần nhất nhỏ hơn tỉ lệ này × trung vị khoảng cách giữa hai mẫu bất kỳ
 * (dữ liệu mẫu sạch: láng giềng gần nhất tối thiểu 0,107; bản thu lại gần như y hệt: 0,007–0,065).
 */
export const NEAR_COPY_RATIO = 0.06;
export const LEAK_ERROR_RATIO = 0.1;
/** Phép so từng cặp chỉ chạy trên chừng này mẫu, lấy đều, để dự án lớn không treo máy. */
export const MAX_PAIRWISE_SAMPLES = 1500;
export const MAX_EVIDENCE = 6;

export interface VectorAuditSample {
  readonly id: string;
  /** Tên lớp đang gắn. */
  readonly label: string;
  /** Nguồn mẫu: micro / webcam / tải lên / bộ mẫu có sẵn. */
  readonly source: string;
}

/** Một đặc điểm đơn giản không phải nội dung (ví dụ độ to), dùng để tìm tín hiệu giả. */
export interface VectorCue {
  /** Mã đặc điểm; phát hiện có mã `<code>-predicts`. */
  readonly code: string;
  readonly valueOf: (id: string) => number | null;
}

export interface VectorAuditInput {
  /** Mọi mẫu thuộc một lớp còn tồn tại, theo thứ tự thêm vào. */
  readonly samples: readonly VectorAuditSample[];
  /** Mọi lớp của dự án (kể cả lớp chưa có mẫu). */
  readonly classNames: readonly string[];
  /** Đặc trưng đã chia Huấn luyện / Kiểm tra; null khi chưa chuẩn bị được. */
  readonly data: VectorData | null;
  /** Phát hiện trên bản ghi gốc, do từng loại tự đo (nhóm missing / noise / shortcut…). */
  readonly recordFindings?: readonly AuditFinding[];
  readonly cues?: readonly VectorCue[];
  /** So mẫu thêm trước với mẫu thêm sau trong từng lớp (mặc định có). Ảnh tự chọn tập thì so hai tập thay vào. */
  readonly checkDrift?: boolean;
  /** Tìm mẫu trùng / gần như chép trên vector (mặc định có). Ảnh dùng dấu vân tay điểm ảnh thay vào, khỏi báo hai lần. */
  readonly checkCopies?: boolean;
  /** Nhóm mà phần đo riêng của từng loại chưa đo được (ví dụ quá ít ảnh Kiểm tra để so hai tập). */
  readonly recordSkips?: readonly AuditSkip[];
}

interface Point {
  readonly id: string;
  /** Thứ tự thêm vào (chỉ số trong samples). */
  readonly order: number;
  readonly split: 'train' | 'test';
  readonly y: number;
  readonly x: readonly number[];
}

interface CheckResult {
  readonly findings: readonly AuditFinding[];
  readonly skip?: AuditSkip;
}

const sample = (id: string): AuditEvidence => ({ kind: 'sample', id });
const ok = (findings: readonly AuditFinding[] = []): CheckResult => ({ findings });
const skipped = (category: AuditCategory, reason: string, params?: Record<string, number>): CheckResult => ({
  findings: [],
  skip: params ? { category, reason, params } : { category, reason },
});

function distance(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] as number) - (b[i] as number);
    s += d * d;
  }
  return Math.sqrt(s);
}

/** Lấy đều tối đa `max` phần tử (giữ thứ tự), để phép so từng cặp không quá chậm ở dự án lớn. */
export function evenSample<T>(items: readonly T[], max: number): readonly T[] {
  if (items.length <= max) return items;
  const step = items.length / max;
  return Array.from({ length: max }, (_, i) => items[Math.floor(i * step)] as T);
}

function median(values: readonly number[]): number {
  return quantile(values, 0.5);
}

function pointsOf(data: VectorData, samples: readonly VectorAuditSample[]): Point[] {
  const order = new Map(samples.map((s, i) => [s.id, i]));
  const pick = (split: 'train' | 'test') =>
    data[split].ids.map((id, i): Point => ({ id, order: order.get(id) ?? 0, split, y: data[split].ys[i] as number, x: data[split].xs[i] as number[] }));
  return [...pick('train'), ...pick('test')].sort((a, b) => a.order - b.order);
}

const nameOf = (data: VectorData, k: number) => data.classNames[k] ?? '';

function labelSuspects(points: readonly Point[], data: VectorData): CheckResult {
  const counts = countLabels(points.map((p) => p.y), data.classNames.length);
  if (Math.min(...counts) <= LABEL_K) return skipped('label', 'few-per-class', { minimum: LABEL_K + 1 });
  const pool = evenSample(points, MAX_PAIRWISE_SAMPLES);
  const suspects = knnLabelSuspects(pool.map((p) => p.x), pool.map((p) => p.y), { k: LABEL_K, minAgree: LABEL_MIN_AGREE });
  const first = suspects[0];
  if (!first) return ok();
  const p = pool[first.index] as Point;
  const params = { count: suspects.length, k: LABEL_K, actual: nameOf(data, p.y), suggested: nameOf(data, first.suggested) };
  return ok([finding('label', 'label-suspects', params, suspects.slice(0, MAX_EVIDENCE).map((s) => sample((pool[s.index] as Point).id)))]);
}

/** Tâm và khoảng cách tới tâm của từng mẫu trong một lớp. */
function spreadOf(members: readonly Point[]): number[] {
  const dim = members[0]?.x.length ?? 0;
  const center = Array.from({ length: dim }, (_, j) => members.reduce((s, p) => s + (p.x[j] as number), 0) / members.length);
  return members.map((p) => distance(p.x, center));
}

function outliers(points: readonly Point[], data: VectorData): AuditFinding[] {
  const found = data.classNames.flatMap((_, k) => {
    const members = points.filter((p) => p.y === k);
    if (members.length < OUTLIER_MIN_CLASS) return [];
    const dist = spreadOf(members);
    const mid = median(dist);
    const mad = median(dist.map((d) => Math.abs(d - mid))) * 1.4826;
    if (mad === 0) return [];
    return members.filter((_, i) => ((dist[i] as number) - mid) / mad > OUTLIER_Z);
  });
  return found.length > 0 ? [finding('noise', 'vector-outliers', { count: found.length }, found.slice(0, MAX_EVIDENCE).map((p) => sample(p.id)))] : [];
}

/** Cặp mẫu y hệt nhau: cùng lớp cùng tập là thừa; khác lớp là chắc chắn có chỗ gắn nhầm. */
function duplicates(points: readonly Point[], data: VectorData): AuditFinding[] {
  const pool = evenSample(points, MAX_PAIRWISE_SAMPLES);
  const repeated: Point[] = [];
  const conflict: Point[][] = [];
  const seen = new Set<number>();
  pool.forEach((p, i) => {
    if (seen.has(i)) return;
    const twins = pool.flatMap((q, j) => (j > i && distance(p.x, q.x) < SAME_DISTANCE ? [j] : []));
    if (twins.length === 0) return;
    twins.forEach((j) => seen.add(j));
    const group = [p, ...twins.map((j) => pool[j] as Point)];
    if (new Set(group.map((g) => g.y)).size > 1) conflict.push(group);
    else for (const split of ['train', 'test'] as const) repeated.push(...group.filter((g) => g.split === split).slice(1));
  });
  const first = conflict[0];
  return [
    ...(repeated.length > 0 ? [finding('noise', 'repeated-samples', { count: repeated.length }, repeated.slice(0, MAX_EVIDENCE).map((p) => sample(p.id)))] : []),
    ...(first
      ? [finding('label', 'conflict-samples', { count: conflict.length, labels: [...new Set(first.map((p) => nameOf(data, p.y)))].join(' / ') }, conflict.flat().slice(0, MAX_EVIDENCE).map((p) => sample(p.id)), 'error')]
      : []),
  ];
}

/** Lớp mà các mẫu gần như một kiểu: độ tản nhỏ hẳn so với các lớp khác. */
function samey(points: readonly Point[], data: VectorData): AuditFinding[] {
  const spreads = data.classNames.map((_, k) => {
    const members = points.filter((p) => p.y === k);
    return members.length >= OUTLIER_MIN_CLASS ? median(spreadOf(members)) : null;
  });
  const measured = spreads.filter((s): s is number => s !== null);
  if (measured.length < 2) return [];
  const typical = median(measured);
  return spreads.flatMap((s, k) =>
    s !== null && typical > 0 && s < typical * SAMEY_RATIO
      ? [finding('coverage', 'samey-samples', { name: nameOf(data, k), percent: Math.round((s / typical) * 100) }, points.filter((p) => p.y === k).slice(0, MAX_EVIDENCE).map((p) => sample(p.id)))]
      : [],
  );
}

/** Thống kê t (Welch) và cỡ hiệu ứng lớn nhất trên các đặc trưng, giữa hai nhóm điểm. */
function largestDifference(a: readonly Point[], b: readonly Point[]): { t: number; effect: number } {
  const dim = a[0]?.x.length ?? 0;
  const moments = (list: readonly Point[], j: number) => {
    const mean = list.reduce((s, p) => s + (p.x[j] as number), 0) / list.length;
    const variance = list.reduce((s, p) => s + ((p.x[j] as number) - mean) ** 2, 0) / Math.max(1, list.length - 1);
    return { mean, variance };
  };
  let best = { t: 0, effect: 0 };
  for (let j = 0; j < dim; j++) {
    const [ma, mb] = [moments(a, j), moments(b, j)];
    const se = Math.sqrt(ma.variance / a.length + mb.variance / b.length);
    const sd = Math.sqrt((ma.variance + mb.variance) / 2);
    if (se < 1e-9 || sd < 1e-9) continue;
    const t = Math.abs(ma.mean - mb.mean) / se;
    if (t > best.t) best = { t, effect: Math.abs(ma.mean - mb.mean) / sd };
  }
  return best;
}

/** Trong từng lớp: mẫu thêm trước và mẫu thêm sau có khác nhau rõ không (đổi phòng, đổi micro, đổi người…). */
function drift(points: readonly Point[], data: VectorData): CheckResult {
  const measured = data.classNames.flatMap((name, k) => {
    const members = points.filter((p) => p.y === k);
    if (members.length < SHIFT_MIN_CLASS) return [];
    const half = Math.floor(members.length / 2);
    const later = members.slice(half);
    return [{ name, later, ...largestDifference(members.slice(0, half), later) }];
  });
  if (measured.length === 0) return skipped('shift', 'few-per-class-order', { minimum: SHIFT_MIN_CLASS });
  const drifted = measured.filter((m) => m.t >= DRIFT_T && m.effect >= DRIFT_EFFECT);
  const first = drifted[0];
  if (!first) return ok();
  return ok([finding('shift', 'drift-over-time', { count: drifted.length, name: first.name }, first.later.slice(0, MAX_EVIDENCE).map((p) => sample(p.id)))]);
}

function shortcuts(samples: readonly VectorAuditSample[], classNames: readonly string[], cues: readonly VectorCue[]): AuditFinding[] {
  const index = new Map(classNames.map((n, k) => [n, k]));
  const labels = samples.map((s) => index.get(s.label) ?? 0);
  const majority = Math.max(...countLabels(labels, classNames.length)) / Math.max(1, labels.length);
  const isShortcut = (acc: number) => acc >= SHORTCUT_ACCURACY && acc - majority >= SHORTCUT_MARGIN;
  const sources = samples.map((s) => s.source);
  const bySource = new Set(sources).size > 1 ? categoricalFeatureAccuracy(sources, labels, classNames.length) : 0;
  const fromCues = cues.flatMap((cue) => {
    const known = samples.flatMap((s, i) => {
      const v = cue.valueOf(s.id);
      return v === null || !Number.isFinite(v) ? [] : [{ v, y: labels[i] as number }];
    });
    if (known.length < MIN_CUE_SAMPLES || known.length < samples.length / 2) return [];
    const acc = numericFeatureAccuracy(known.map((k) => k.v), known.map((k) => k.y), classNames.length);
    return isShortcut(acc) ? [finding('shortcut', `${cue.code}-predicts`, { percent: Math.floor(acc * 100) })] : [];
  });
  return [...(isShortcut(bySource) ? [finding('shortcut', 'source-predicts', { percent: Math.floor(bySource * 100) })] : []), ...fromCues];
}

/** Mẫu Kiểm tra y hệt hoặc gần như chép một mẫu Huấn luyện: điểm Kiểm tra cao giả. */
function leaks(points: readonly Point[]): AuditFinding[] {
  const pool = evenSample(points, MAX_PAIRWISE_SAMPLES);
  const few = evenSample(pool, TYPICAL_DISTANCE_SAMPLES);
  const pairs: number[] = [];
  for (let i = 0; i < few.length; i++) for (let j = i + 1; j < few.length; j++) pairs.push(distance((few[i] as Point).x, (few[j] as Point).x));
  const typical = median(pairs);
  const train = pool.filter((p) => p.split === 'train');
  const test = pool.filter((p) => p.split === 'test');
  const exact: AuditEvidence[] = [];
  const near: AuditEvidence[] = [];
  for (const t of test) {
    let best: Point | null = null;
    let bestDistance = Infinity;
    for (const p of train) {
      const d = distance(p.x, t.x);
      if (d < bestDistance) [best, bestDistance] = [p, d];
    }
    if (!best) continue;
    const pair: AuditEvidence = { kind: 'pair', a: best.id, b: t.id };
    if (bestDistance < SAME_DISTANCE) exact.push(pair);
    else if (bestDistance < typical * NEAR_COPY_RATIO) near.push(pair);
  }
  const severity = (count: number) => (test.length > 0 && count / test.length >= LEAK_ERROR_RATIO ? 'error' : 'warn');
  return [
    ...(exact.length > 0 ? [finding('leak', 'duplicate-across', { count: exact.length, test: test.length }, exact.slice(0, MAX_EVIDENCE), severity(exact.length))] : []),
    ...(near.length > 0 ? [finding('leak', 'near-copy-across', { count: near.length, test: test.length }, near.slice(0, MAX_EVIDENCE), severity(exact.length + near.length))] : []),
  ];
}

/** Phân tích toàn bộ: trả về phiếu sức khỏe dữ liệu cho dự án âm thanh / tư thế. */
export function auditVectors({ samples, classNames, data, recordFindings = [], cues = [], checkDrift = true, checkCopies = true, recordSkips = [] }: VectorAuditInput): AuditReport {
  const index = new Map(classNames.map((n, k) => [n, k]));
  const labels = samples.map((s) => index.get(s.label) ?? 0);
  const filled = classNames.filter((_, k) => labels.includes(k));
  const filledLabels = samples.map((s) => filled.indexOf(s.label));
  const fromRecords = [...recordFindings, ...amountFindings(labels, classNames), ...imbalanceFindings(filledLabels, filled), ...shortcuts(samples, classNames, cues)];

  if (!data) {
    const measured = new Set<AuditCategory>(['missing', 'noise', 'imbalance', 'shortcut']);
    const skips = AUDIT_CATEGORIES.filter((c) => !measured.has(c)).map((category): AuditSkip => ({ category, reason: 'not-prepared' }));
    return buildReport(fromRecords, skips);
  }

  const points = pointsOf(data, samples);
  const label = labelSuspects(points, data);
  const shift = checkDrift ? drift(points, data) : ok();
  const findings = [
    ...fromRecords,
    ...outliers(points, data),
    ...(checkCopies ? duplicates(points, data) : []),
    ...label.findings,
    ...samey(points, data),
    ...thinTestFindings(data.test.ys, data.classNames),
    ...shift.findings,
    ...(checkCopies ? leaks(points) : []),
  ];
  return buildReport(findings, [label.skip, shift.skip, ...recordSkips].filter((s): s is AuditSkip => s !== undefined));
}
