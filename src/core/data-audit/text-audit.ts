/**
 * Phân tích lỗi cho dữ liệu văn bản (phân loại câu): 8 nhóm lỗi trên các câu và cách chia Huấn luyện / Kiểm tra đang cài.
 * Câu được so bằng tập âm tiết (cosine trên vector 0/1): số hay tên riêng hiếm không lấn át như TF-IDF.
 * Ngưỡng đã đo trên hai bộ mẫu căng tin, chủ đề và bản "nhiễm độc" (text-audit.test.ts).
 *
 * Sai nhãn: chỉ báo câu trùng mà khác nhãn. Đã thử kiểm tra chéo Naive Bayes: với vài chục câu, câu gắn nhầm
 * (xác suất nhãn 0,006) không tách được khỏi câu đúng nhưng ít từ (0,007), nên không dùng để nghi.
 */
import type { TextData, TextExample } from '@/core/text/text-model';
import { tokenize } from '@/core/text/vectorize';
import { amountFindings, finding, imbalanceFindings, MIN_PER_CLASS, thinTestFindings } from './class-checks';
import { buildReport } from './report';
import { AUDIT_CATEGORIES, type AuditEvidence, type AuditFinding, type AuditReport, type AuditSkip } from './types';
import { groupGuessAccuracy } from './vector-checks';

/** Dòng thiếu câu hoặc nhãn từ tỉ lệ này: lỗi nặng. */
export const MISSING_ERROR_RATIO = 0.3;
/** Câu ít hơn chừng này âm tiết gần như không có thông tin. */
export const SHORT_TOKENS = 3;
/** Một lớp mà các câu giống nhau trung bình từ mức này: na ná một khuôn (bộ mẫu: tối đa 0,10; lớp dập khuôn: 0,86). */
export const SAMEY_SIMILARITY = 0.5;
export const SHIFT_K = 5;
export const SHIFT_GUESS = 0.75;
export const MIN_TEST_SENTENCES = 10;
/** Một âm tiết có trong từ tỉ lệ này câu của một lớp và không có ở lớp nào khác: dấu hiệu quá dễ. */
export const ONLY_WORD_SHARE = 0.6;
/** …chỉ xét lớp có từ chừng này câu. */
export const ONLY_WORD_MIN_CLASS = 8;
/**
 * Câu Kiểm tra giống một câu Huấn luyện CÙNG NHÃN từ mức này (không trùng hẳn): gần như chép lại.
 * Bộ mẫu: hai câu khác nhau giống nhau tối đa 0,75; thêm một chữ vào câu 4 âm tiết: 0,89.
 */
export const NEAR_COPY_SIMILARITY = 0.85;
export const LEAK_ERROR_RATIO = 0.1;
export const MAX_EVIDENCE = 6;
/** Phép so từng cặp (đoán tập, độ giống trong lớp) chỉ chạy trên chừng này câu, lấy đều, để bảng lớn không treo máy. */
export const MAX_PAIRWISE_SENTENCES = 1500;
export const MAX_SAMEY_PER_CLASS = 300;

export interface TextAuditInput {
  /** Mọi dòng của bảng theo thứ tự (dòng n là examples[n − 1]). */
  readonly examples: readonly TextExample[];
  /** Câu đã chia Huấn luyện / Kiểm tra; null khi chưa chuẩn bị được (quá ít câu, một lớp…). */
  readonly data: TextData | null;
}

interface Sentence {
  readonly rowNumber: number;
  readonly split: 'train' | 'test';
  readonly y: number;
  readonly text: string;
  readonly tokens: readonly string[];
  /** Câu đã chuẩn hóa (chữ thường, bỏ dấu câu): để tìm câu trùng. */
  readonly key: string;
}

interface Prepared {
  readonly data: TextData;
  readonly sentences: readonly Sentence[];
  /** Tập âm tiết của mỗi câu (chỉ số từ vựng, đã sắp tăng, không lặp). */
  readonly bags: readonly Bag[];
}

interface CheckResult {
  readonly findings: readonly AuditFinding[];
  readonly skip?: AuditSkip;
}

const rowEvidence = (rowNumber: number): AuditEvidence => ({ kind: 'sample', id: `row-${rowNumber}` });
const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

type Bag = readonly number[];

/** Cosine giữa hai vector 0/1 theo tập âm tiết: số âm tiết chung / √(|A|·|B|). Câu không có âm tiết: 0. */
export function bagCosine(a: Bag, b: Bag): number {
  if (a.length === 0 || b.length === 0) return 0;
  let shared = 0;
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const [x, y] = [a[i] as number, b[j] as number];
    if (x === y) {
      shared++;
      i++;
      j++;
    } else if (x < y) i++;
    else j++;
  }
  return shared / Math.sqrt(a.length * b.length);
}

const bagDistance = (a: Bag, b: Bag) => 1 - bagCosine(a, b);

/** Lấy đều tối đa `max` phần tử (giữ thứ tự). */
function evenSample<T>(items: readonly T[], max: number): readonly T[] {
  if (items.length <= max) return items;
  const step = items.length / max;
  return Array.from({ length: max }, (_, i) => items[Math.floor(i * step)] as T);
}

function prepare(data: TextData): Prepared {
  const pick = (split: 'train' | 'test') =>
    data[split].texts.map((text, i) => {
      const tokens = tokenize(text);
      return { rowNumber: data[split].rowNumbers[i] as number, split, y: data[split].y[i] as number, text, tokens, key: tokens.join(' ') };
    });
  const sentences = [...pick('train'), ...pick('test')].sort((a, b) => a.rowNumber - b.rowNumber);
  const vocab = new Map<string, number>();
  for (const sentence of sentences) for (const tok of sentence.tokens) if (!vocab.has(tok)) vocab.set(tok, vocab.size);
  const bags = sentences.map((sentence) => [...new Set(sentence.tokens.map((tok) => vocab.get(tok) as number))].sort((a, b) => a - b));
  return { data, sentences, bags };
}

/** Dòng thiếu câu hoặc thiếu nhãn (bị bỏ). Chỉ cần bảng gốc. */
function emptyRows(examples: readonly TextExample[]): AuditFinding[] {
  const rows = examples.flatMap((e, i) => (e.text.trim() === '' || e.label.trim() === '' ? [i + 1] : []));
  if (rows.length === 0) return [];
  const severity = rows.length / examples.length >= MISSING_ERROR_RATIO ? 'error' : 'warn';
  return [finding('missing', 'empty-rows', { count: rows.length, percent: percent(rows.length, examples.length) }, rows.slice(0, MAX_EVIDENCE).map(rowEvidence), severity)];
}

/** Câu quá ngắn, câu không có chữ nào. Chỉ cần bảng gốc. */
function oddSentences(examples: readonly TextExample[]): AuditFinding[] {
  const usable = examples.flatMap((e, i) => (e.text.trim() === '' || e.label.trim() === '' ? [] : [{ row: i + 1, text: e.text }]));
  const noLetters = usable.filter((u) => !/\p{L}/u.test(u.text));
  const short = usable.filter((u) => /\p{L}/u.test(u.text) && tokenize(u.text).length < SHORT_TOKENS);
  return [
    ...(short.length > 0 ? [finding('noise', 'short-sentences', { count: short.length, minimum: SHORT_TOKENS }, short.slice(0, MAX_EVIDENCE).map((u) => rowEvidence(u.row)))] : []),
    ...(noLetters.length > 0 ? [finding('noise', 'no-letters', { count: noLetters.length }, noLetters.slice(0, MAX_EVIDENCE).map((u) => rowEvidence(u.row)))] : []),
  ];
}

/** Nhóm các câu trùng nhau (sau chuẩn hóa) theo khóa. Câu không có âm tiết nào (chỉ biểu tượng, dấu câu) đã báo riêng, không đem so. */
function byKey(sentences: readonly Sentence[]): Map<string, Sentence[]> {
  const groups = new Map<string, Sentence[]>();
  for (const s of sentences) {
    if (s.tokens.length === 0) continue;
    const list = groups.get(s.key);
    if (list) list.push(s);
    else groups.set(s.key, [s]);
  }
  return groups;
}

/** Cùng một câu, cùng nhãn, lặp lại trong cùng một tập (bản rơi sang tập kia là rò rỉ, báo riêng). */
function repeated({ sentences }: Prepared): AuditFinding[] {
  const extra = [...byKey(sentences).values()].flatMap((group) => {
    if (new Set(group.map((s) => s.y)).size > 1) return [];
    return (['train', 'test'] as const).flatMap((split) => group.filter((s) => s.split === split).slice(1));
  });
  return extra.length > 0 ? [finding('noise', 'repeated', { count: extra.length }, extra.slice(0, MAX_EVIDENCE).map((s) => rowEvidence(s.rowNumber)))] : [];
}

/** Cùng một câu mà gắn hai nhãn khác nhau: chắc chắn có một chỗ sai hoặc câu không rõ nghĩa. */
function conflicts({ sentences, data }: Prepared): AuditFinding[] {
  const groups = [...byKey(sentences).values()].filter((g) => new Set(g.map((s) => s.y)).size > 1);
  if (groups.length === 0) return [];
  const first = groups[0] as Sentence[];
  const labels = [...new Set(first.map((s) => data.classNames[s.y] ?? ''))].join(' / ');
  const evidence = groups.flatMap((g) => g.map((s) => rowEvidence(s.rowNumber))).slice(0, MAX_EVIDENCE);
  return [finding('label', 'conflict', { count: groups.length, text: first[0]?.text ?? '', labels }, evidence)];
}

/** Lớp mà các câu na ná nhau: máy chỉ học một kiểu nói. */
function samey({ sentences, bags, data }: Prepared): AuditFinding[] {
  return data.classNames.flatMap((name, k) => {
    const idx = evenSample(sentences.flatMap((s, i) => (s.y === k ? [i] : [])), MAX_SAMEY_PER_CLASS);
    if (idx.length < MIN_PER_CLASS) return [];
    let sum = 0;
    let pairs = 0;
    for (let a = 0; a < idx.length; a++) {
      for (let b = a + 1; b < idx.length; b++) {
        sum += bagCosine(bags[idx[a] as number] as Bag, bags[idx[b] as number] as Bag);
        pairs++;
      }
    }
    const mean = sum / pairs;
    return mean >= SAMEY_SIMILARITY ? [finding('coverage', 'samey-class', { name, percent: Math.round(mean * 100) }, idx.slice(0, MAX_EVIDENCE).map((i) => rowEvidence((sentences[i] as Sentence).rowNumber)))] : [];
  });
}

function shift({ sentences, bags }: Prepared): CheckResult {
  const testCount = sentences.filter((s) => s.split === 'test').length;
  if (testCount < MIN_TEST_SENTENCES) return { findings: [], skip: { category: 'shift', reason: 'few-test', params: { minimum: MIN_TEST_SENTENCES } } };
  const sample = evenSample(sentences.map((s, i) => ({ bag: bags[i] as Bag, group: s.split === 'test' ? 1 : 0 })), MAX_PAIRWISE_SENTENCES);
  const score = groupGuessAccuracy(sample.map((x) => x.bag), sample.map((x) => x.group), SHIFT_K, bagDistance);
  return { findings: score >= SHIFT_GUESS ? [finding('shift', 'split-differs', { percent: Math.round(score * 100) })] : [] };
}

/** Âm tiết gần như chỉ lớp này có: tên nhãn nằm trong câu, hay một từ khuôn mẫu lặp lại. */
function onlyWords({ sentences, data }: Prepared): AuditFinding[] {
  const labelTokens = new Set(data.classNames.flatMap((n) => tokenize(n)));
  return data.classNames.flatMap((name, k) => {
    const own = sentences.filter((s) => s.y === k);
    if (own.length < ONLY_WORD_MIN_CLASS) return [];
    const elsewhere = new Set(sentences.filter((s) => s.y !== k).flatMap((s) => s.tokens));
    const share = new Map<string, number>();
    for (const s of own) for (const tok of new Set(s.tokens)) if (!elsewhere.has(tok)) share.set(tok, (share.get(tok) ?? 0) + 1);
    const [word, count] = [...share.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    if (count / own.length < ONLY_WORD_SHARE) return [];
    const code = labelTokens.has(word) ? 'label-in-text' : 'only-word';
    const evidence = own.filter((s) => s.tokens.includes(word)).slice(0, MAX_EVIDENCE).map((s) => rowEvidence(s.rowNumber));
    return [finding('shortcut', code, { word, name, percent: percent(count, own.length) }, evidence)];
  });
}

function leaks({ sentences, bags }: Prepared): AuditFinding[] {
  const train = sentences.flatMap((s, i) => (s.split === 'train' ? [i] : []));
  const test = sentences.flatMap((s, i) => (s.split === 'test' ? [i] : []));
  // câu Huấn luyện đầu tiên theo (câu đã chuẩn hóa, nhãn); câu không có âm tiết không đem so
  const trainByKey = new Map<string, number>();
  for (const i of train) {
    const s = sentences[i] as Sentence;
    const key = `${s.y}:${s.key}`;
    if (s.tokens.length > 0 && !trainByKey.has(key)) trainByKey.set(key, i);
  }
  const exact: { a: number; b: number }[] = [];
  const near: { a: number; b: number }[] = [];
  for (const j of test) {
    const t = sentences[j] as Sentence;
    const twin = t.tokens.length > 0 ? trainByKey.get(`${t.y}:${t.key}`) : undefined;
    if (twin !== undefined) {
      exact.push({ a: (sentences[twin] as Sentence).rowNumber, b: t.rowNumber });
      continue;
    }
    const close = train.find((i) => (sentences[i] as Sentence).y === t.y && bagCosine(bags[i] as Bag, bags[j] as Bag) >= NEAR_COPY_SIMILARITY);
    if (close !== undefined) near.push({ a: (sentences[close] as Sentence).rowNumber, b: t.rowNumber });
  }
  const pairs = (list: readonly { a: number; b: number }[]) => list.slice(0, MAX_EVIDENCE).map((p): AuditEvidence => ({ kind: 'pair', a: `row-${p.a}`, b: `row-${p.b}` }));
  return [
    ...(exact.length > 0 ? [finding('leak', 'duplicate-across', { count: exact.length, test: test.length }, pairs(exact), exact.length / test.length >= LEAK_ERROR_RATIO ? 'error' : 'warn')] : []),
    ...(near.length > 0 ? [finding('leak', 'near-copy-across', { count: near.length, test: test.length }, pairs(near))] : []),
  ];
}

/** Phân tích toàn bộ: trả về phiếu sức khỏe dữ liệu văn bản. */
export function auditText({ examples, data }: TextAuditInput): AuditReport {
  const fromTable = [...emptyRows(examples), ...oddSentences(examples)];
  if (!data) {
    const measured = new Set<AuditSkip['category']>(['missing', 'noise']);
    return buildReport(fromTable, AUDIT_CATEGORIES.filter((c) => !measured.has(c)).map((category) => ({ category, reason: 'not-prepared' })));
  }
  const p = prepare(data);
  const ys = p.sentences.map((s) => s.y);
  const shifted = shift(p);
  const findings = [
    ...fromTable,
    ...amountFindings(ys, data.classNames),
    ...repeated(p),
    ...conflicts(p),
    ...imbalanceFindings(ys, data.classNames),
    ...thinTestFindings(p.sentences.filter((s) => s.split === 'test').map((s) => s.y), data.classNames),
    ...samey(p),
    ...shifted.findings,
    ...onlyWords(p),
    ...leaks(p),
  ];
  return buildReport(findings, shifted.skip ? [shifted.skip] : []);
}
