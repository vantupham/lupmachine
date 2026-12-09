/**
 * Phân tích lỗi cho dữ liệu bảng: 8 nhóm lỗi trên các cột đã chọn và cách chia Huấn luyện / Kiểm tra đang cài.
 * Ngưỡng đã đo trên iris, penguins và bản "nhiễm độc" của chúng (tabular-audit.test.ts).
 */
import { parseNumber, type ColumnSummary } from '@/core/tabular/columns';
import type { PreparedData } from '@/core/tabular/prepare';
import { buildReport } from './report';
import {
  categoricalFeatureAccuracy,
  categoricalFeatureStrength,
  numericFeatureAccuracy,
  numericFeatureStrength,
} from './shortcut';
import { countLabels } from './stats';
import {
  cellsAt,
  checkCellNoise,
  checkIdColumns,
  checkMissingCells,
  isIdLike,
  MAX_EVIDENCE,
  rowEvidence,
  selectedColumns,
  type TableAuditInput,
} from './tabular-table-checks';
import { AUDIT_CATEGORIES, type AuditEvidence, type AuditFinding, type AuditReport, type AuditSkip } from './types';
import { groupGuessAccuracy, knnLabelSuspects } from './vector-checks';

export const SMALL_DATA_ROWS = 30;
/** Lớp hoặc giá trị có ít hơn chừng này dòng là quá ít. */
export const MIN_ROWS_PER_GROUP = 5;
/** Láng giềng cho kiểm tra sai nhãn: cả k láng giềng cùng thuộc một lớp khác mới nghi. */
export const LABEL_K = 5;
export const LABEL_MIN_AGREE = 5;
export const IMBALANCE_WARN = 0.5;
export const IMBALANCE_ERROR = 0.2;
/** Hồi quy: chừng này phần dòng dồn trong một khoảng… */
export const SKEW_SHARE = 0.8;
/** …rộng không quá tỉ lệ này của cả khoảng giá trị. */
export const SKEW_WIDTH = 0.2;
export const MIN_TEST_PER_CLASS = 2;
export const MIN_TEST_ROWS = 10;
/** Đoán đúng dòng nào thuộc Huấn luyện / Kiểm tra từ mức này: hai tập khác nhau rõ. */
export const SHIFT_GUESS = 0.75;
/** Một cột một mình đoán đúng từ mức này: nghi "lộ đáp án" (iris: cột tốt nhất 95 %). */
export const ANSWER_COLUMN = 0.98;
/** …từ mức này: gần như chép lại đáp án, lỗi nặng. */
export const ANSWER_COLUMN_ERROR = 0.995;
/** Dòng Kiểm tra trùng dòng Huấn luyện (cả đáp án) từ tỉ lệ này: lỗi nặng… */
export const LEAK_ERROR_RATIO = 0.1;
/** …khi có ít nhất chừng này cột đặc trưng (ít cột thì trùng tình cờ là bình thường). */
export const LEAK_ERROR_MIN_FEATURES = 3;
/** Cột chữ có số giá trị khác nhau vượt tỉ lệ này so với số dòng thì không chấm "lộ đáp án" (đoán đúng chỉ vì học thuộc). */
export const ANSWER_MAX_DISTINCT_RATIO = 0.5;
/** Quá chừng này dòng thì các kiểm tra láng giềng chỉ chạy trên mẫu con đều nhau. */
export const MAX_NEIGHBOR_ROWS = 2000;

export interface TabularAuditInput extends TableAuditInput {
  /** Bảng đã chuẩn bị cho mô hình; null khi chưa chuẩn bị được (khi đó chỉ đo phần dựa trên bảng gốc). */
  readonly data: PreparedData | null;
}

interface Row {
  readonly rowNumber: number;
  readonly split: 'train' | 'test';
  readonly y: number;
  readonly scaled: readonly number[];
}

interface Prepared extends TableAuditInput {
  readonly data: PreparedData;
  readonly rows: readonly Row[];
}

interface CheckResult {
  readonly findings: readonly AuditFinding[];
  readonly skip?: AuditSkip;
}

function rowsOf(data: PreparedData): Row[] {
  const pick = (split: 'train' | 'test') =>
    data[split].y.map((y, i) => ({ rowNumber: data[split].rowNumbers[i] as number, split, y, scaled: data[split].scaled[i] as number[] }));
  return [...pick('train'), ...pick('test')].sort((a, b) => a.rowNumber - b.rowNumber);
}

/** Mẫu con đều nhau (cố định) khi bảng quá lớn cho các phép so láng giềng. */
function neighborSample(rows: readonly Row[]): readonly Row[] {
  if (rows.length <= MAX_NEIGHBOR_ROWS) return rows;
  const step = rows.length / MAX_NEIGHBOR_ROWS;
  return Array.from({ length: MAX_NEIGHBOR_ROWS }, (_, i) => rows[Math.floor(i * step)] as Row);
}

const nameOf = (data: PreparedData, k: number) => data.classNames[k] ?? '';
const finding = (category: AuditFinding['category'], code: string, params: AuditFinding['params'], evidence: readonly AuditEvidence[] = [], severity: AuditFinding['severity'] = 'warn'): AuditFinding => ({
  category,
  severity,
  code,
  params,
  evidence,
});

function checkAmount({ data, rows }: Prepared): AuditFinding[] {
  const small = rows.length < SMALL_DATA_ROWS ? [finding('missing', 'small-data', { count: rows.length, minimum: SMALL_DATA_ROWS })] : [];
  if (data.task !== 'classification') return small;
  const few = countLabels(rows.map((r) => r.y), data.classNames.length).flatMap((count, k) =>
    count < MIN_ROWS_PER_GROUP ? [finding('missing', 'few-per-class', { name: nameOf(data, k), count, minimum: MIN_ROWS_PER_GROUP })] : [],
  );
  return [...small, ...few];
}

function checkLabels({ data, rows }: Prepared): CheckResult {
  if (data.task !== 'classification') return { findings: [], skip: { category: 'label', reason: 'regression' } };
  const counts = countLabels(rows.map((r) => r.y), data.classNames.length);
  if (Math.min(...counts) < LABEL_K) return { findings: [], skip: { category: 'label', reason: 'few-per-class', params: { minimum: LABEL_K } } };
  const sample = neighborSample(rows);
  const suspects = knnLabelSuspects(sample.map((r) => r.scaled), sample.map((r) => r.y), { k: LABEL_K, minAgree: LABEL_MIN_AGREE });
  const first = suspects[0];
  if (!first) return { findings: [] };
  const row = sample[first.index] as Row;
  return {
    findings: [
      finding(
        'label',
        'label-suspects',
        { count: suspects.length, k: LABEL_K, row: row.rowNumber, actual: nameOf(data, row.y), suggested: nameOf(data, first.suggested) },
        suspects.slice(0, MAX_EVIDENCE).map((s) => rowEvidence((sample[s.index] as Row).rowNumber)),
      ),
    ],
  };
}

function classImbalance(data: PreparedData, rows: readonly Row[]): AuditFinding[] {
  const counts = countLabels(rows.map((r) => r.y), data.classNames.length);
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const ratio = max === 0 ? 1 : min / max;
  if (ratio >= IMBALANCE_WARN) return [];
  const params = { smallest: nameOf(data, counts.indexOf(min)), smallestCount: min, largest: nameOf(data, counts.indexOf(max)), largestCount: max };
  return [finding('imbalance', 'imbalance', params, [], ratio < IMBALANCE_ERROR ? 'error' : 'warn')];
}

/** Hồi quy: phần lớn giá trị cần dự đoán dồn vào một khoảng hẹp, hai đầu có rất ít dòng để học. */
function targetSkew(rows: readonly Row[]): AuditFinding[] {
  const ys = rows.map((r) => r.y).sort((a, b) => a - b);
  const range = (ys.at(-1) ?? 0) - (ys[0] ?? 0);
  const window = Math.ceil(ys.length * SKEW_SHARE);
  if (range <= 0 || window >= ys.length) return [];
  let from = 0;
  for (let i = 1; i + window - 1 < ys.length; i++) {
    if ((ys[i + window - 1] as number) - (ys[i] as number) < (ys[from + window - 1] as number) - (ys[from] as number)) from = i;
  }
  const low = ys[from] as number;
  const high = ys[from + window - 1] as number;
  if (high - low > range * SKEW_WIDTH) return [];
  return [finding('imbalance', 'target-skew', { percent: Math.round(SKEW_SHARE * 100), low, high, min: ys[0] as number, max: ys.at(-1) as number })];
}

function checkImbalance({ data, rows }: Prepared): AuditFinding[] {
  return data.task === 'classification' ? classImbalance(data, rows) : targetSkew(rows);
}

function rareCategories(input: Prepared): AuditFinding[] {
  const rowNumbers = input.rows.map((r) => r.rowNumber);
  return selectedColumns(input).flatMap((col): AuditFinding[] => {
    if (col.kind !== 'categorical' || col.name === input.target) return [];
    const cells = cellsAt(input.table, col, rowNumbers);
    const counts = new Map<string, number>();
    for (const c of cells) counts.set(c, (counts.get(c) ?? 0) + 1);
    if (counts.size < 2) return [];
    const rare = [...counts.entries()].filter(([, n]) => n < MIN_ROWS_PER_GROUP).map(([v]) => v);
    if (rare.length === 0) return [];
    const evidence = rowNumbers.filter((_, i) => rare.includes(cells[i] as string)).slice(0, MAX_EVIDENCE).map(rowEvidence);
    return [finding('coverage', 'rare-category', { column: col.name, values: rare.join(', '), minimum: MIN_ROWS_PER_GROUP }, [{ kind: 'column', name: col.name }, ...evidence])];
  });
}

function checkCoverage(input: Prepared): AuditFinding[] {
  const { data, rows } = input;
  const test = rows.filter((r) => r.split === 'test');
  const thinTest =
    data.task === 'classification'
      ? countLabels(test.map((r) => r.y), data.classNames.length).flatMap((count, k) =>
          count < MIN_TEST_PER_CLASS ? [finding('coverage', 'few-test-per-class', { name: nameOf(data, k), count, minimum: MIN_TEST_PER_CLASS })] : [],
        )
      : test.length < MIN_TEST_ROWS
        ? [finding('coverage', 'few-test-rows', { count: test.length, minimum: MIN_TEST_ROWS })]
        : [];
  return [...rareCategories(input), ...thinTest];
}

function checkShift({ rows }: Prepared): CheckResult {
  const testCount = rows.filter((r) => r.split === 'test').length;
  if (testCount < MIN_TEST_ROWS) return { findings: [], skip: { category: 'shift', reason: 'few-test', params: { minimum: MIN_TEST_ROWS } } };
  const sample = neighborSample(rows);
  const score = groupGuessAccuracy(sample.map((r) => r.scaled), sample.map((r) => (r.split === 'test' ? 1 : 0)), LABEL_K);
  return { findings: score >= SHIFT_GUESS ? [finding('shift', 'split-differs', { percent: Math.round(score * 100) })] : [] };
}

function featureScore(input: Prepared, col: ColumnSummary): number {
  const cells = cellsAt(input.table, col, input.rows.map((r) => r.rowNumber));
  const ys = input.rows.map((r) => r.y);
  const numbers = () => cells.map((c) => parseNumber(c) as number);
  if (input.data.task === 'classification') {
    const k = input.data.classNames.length;
    return col.kind === 'numeric' ? numericFeatureAccuracy(numbers(), ys, k) : categoricalFeatureAccuracy(cells, ys, k);
  }
  return col.kind === 'numeric' ? numericFeatureStrength(numbers(), ys) : categoricalFeatureStrength(cells, ys);
}

function duplicatesAcross(input: Prepared): AuditFinding[] {
  const features = selectedColumns(input).filter((c) => c.name !== input.target);
  // so cả đáp án; số viết khác nhau ("5" và "5.0", "5,1" và "5.1") vẫn là một
  const cellKey = (cell: string) => {
    const n = parseNumber(cell);
    return n === null ? cell.trim() : String(n);
  };
  const keyOf = (r: Row) => [...features.map((c) => cellKey(input.table.rows[r.rowNumber - 1]?.[c.index] ?? '')), String(r.y)].join('\t');
  const trainKeys = new Map<string, number>();
  for (const r of input.rows) {
    if (r.split === 'train' && !trainKeys.has(keyOf(r))) trainKeys.set(keyOf(r), r.rowNumber);
  }
  const test = input.rows.filter((r) => r.split === 'test');
  const leaked = test.flatMap((r) => {
    const twin = trainKeys.get(keyOf(r));
    return twin === undefined ? [] : [{ test: r.rowNumber, train: twin }];
  });
  if (leaked.length === 0) return [];
  const evidence = leaked.slice(0, MAX_EVIDENCE).map((p): AuditEvidence => ({ kind: 'pair', a: `row-${p.train}`, b: `row-${p.test}` }));
  // ít cột thì dòng khác nhau vẫn dễ trùng tình cờ: chỉ coi là lỗi nặng khi có đủ cột
  const isSerious = features.length >= LEAK_ERROR_MIN_FEATURES && leaked.length / test.length >= LEAK_ERROR_RATIO;
  return [finding('leak', 'duplicate-across', { count: leaked.length, test: test.length }, evidence, isSerious ? 'error' : 'warn')];
}

function answerColumns(input: Prepared): AuditFinding[] {
  const code = input.data.task === 'classification' ? 'answer-column' : 'answer-column-r';
  return selectedColumns(input).flatMap((col) => {
    if (col.name === input.target || isIdLike(col)) return [];
    if (col.kind === 'categorical' && col.categories.length > input.rows.length * ANSWER_MAX_DISTINCT_RATIO) return [];
    const score = featureScore(input, col);
    if (score < ANSWER_COLUMN) return [];
    return [finding('leak', code, { column: col.name, percent: Math.floor(score * 100) }, [{ kind: 'column', name: col.name }], score >= ANSWER_COLUMN_ERROR ? 'error' : 'warn')];
  });
}

const notPrepared = (category: AuditSkip['category']): AuditSkip => ({ category, reason: 'not-prepared' });

/** Phân tích toàn bộ: trả về phiếu sức khỏe dữ liệu bảng. */
export function auditTabular(input: TabularAuditInput): AuditReport {
  const fromTable = [...checkMissingCells(input), ...checkCellNoise(input), ...checkIdColumns(input)];
  if (!input.data) {
    const measured = new Set<AuditSkip['category']>(['missing', 'noise', 'shortcut']);
    return buildReport(fromTable, AUDIT_CATEGORIES.filter((c) => !measured.has(c)).map(notPrepared));
  }
  const prepared: Prepared = { ...input, data: input.data, rows: rowsOf(input.data) };
  const label = checkLabels(prepared);
  const shift = checkShift(prepared);
  const findings = [
    ...fromTable,
    ...checkAmount(prepared),
    ...label.findings,
    ...checkImbalance(prepared),
    ...checkCoverage(prepared),
    ...shift.findings,
    ...duplicatesAcross(prepared),
    ...answerColumns(prepared),
  ];
  return buildReport(findings, [label.skip, shift.skip].filter((s): s is AuditSkip => s !== undefined));
}
