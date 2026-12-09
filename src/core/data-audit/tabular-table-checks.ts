/**
 * Phần phân tích lỗi bảng chỉ cần bảng gốc và các cột đã chọn: chạy được cả khi bảng chưa chuẩn bị được
 * cho mô hình (ví dụ một ô gõ nhầm chữ làm cột số thành cột chữ).
 */
import { isMissing, parseNumber, type ColumnSummary } from '@/core/tabular/columns';
import type { ParsedTable } from '@/core/tabular/csv';
import { tukeyFence } from './stats';
import type { AuditEvidence, AuditFinding } from './types';

/** Dòng thiếu từ tỉ lệ này trở lên: lỗi nặng (bỏ quá nhiều dữ liệu). */
export const MISSING_ERROR_RATIO = 0.3;
/** Hàng rào Tukey cho ngoại lệ xa. */
export const OUTLIER_FENCE = 3;
/** Cột số cần ít nhất chừng này giá trị mới tìm ngoại lệ. */
export const MIN_OUTLIER_VALUES = 8;
/** Cột phân loại mà từ tỉ lệ này ô trở lên là số: các ô chữ còn lại nhiều khả năng gõ nhầm. */
export const MOSTLY_NUMBER_RATIO = 0.8;
/** Cột số thứ tự cần ít nhất chừng này dòng (bảng nhỏ dễ trùng hợp). */
export const INDEX_MIN_ROWS = 30;
/** Cột chữ có hơn chừng này giá trị và gần như mỗi dòng một giá trị: giống mã định danh. */
export const ID_LIKE_MIN_DISTINCT = 10;
export const ID_LIKE_RATIO = 0.9;
/** Tối đa bằng chứng giữ lại cho mỗi phát hiện. */
export const MAX_EVIDENCE = 6;

export interface TableAuditInput {
  readonly table: ParsedTable;
  readonly columns: readonly ColumnSummary[];
  readonly target: string;
  /** Các cột đặc trưng đang chọn. */
  readonly features: readonly string[];
}

export const rowEvidence = (rowNumber: number): AuditEvidence => ({ kind: 'sample', id: `row-${rowNumber}` });
const columnEvidence = (name: string): AuditEvidence => ({ kind: 'column', name });
const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

/** Cột đặc trưng (theo thứ tự đã chọn), rồi cột cần dự đoán. */
export function selectedColumns(input: TableAuditInput): ColumnSummary[] {
  const names = [...input.features.filter((f) => f !== input.target), input.target];
  return names.flatMap((n) => input.columns.find((c) => c.name === n) ?? []);
}

/** Ô (đã bỏ khoảng trắng) của một cột trên các dòng 1-based cho trước. */
export function cellsAt(table: ParsedTable, column: ColumnSummary, rowNumbers: readonly number[]): string[] {
  return rowNumbers.map((n) => (table.rows[n - 1]?.[column.index] ?? '').trim());
}

export function checkMissingCells(input: TableAuditInput): AuditFinding[] {
  const cols = selectedColumns(input);
  const rows = input.table.rows.flatMap((r, i) => (cols.some((c) => isMissing(r[c.index] ?? '')) ? [i + 1] : []));
  if (rows.length === 0) return [];
  const worst = cols.filter((c) => c.missing > 0).sort((a, b) => b.missing - a.missing);
  return [
    {
      category: 'missing',
      severity: rows.length / input.table.rows.length >= MISSING_ERROR_RATIO ? 'error' : 'warn',
      code: 'missing-cells',
      params: { count: rows.length, percent: percent(rows.length, input.table.rows.length), columns: worst.map((c) => c.name).join(', ') },
      evidence: [...worst.slice(0, 3).map((c) => columnEvidence(c.name)), ...rows.slice(0, MAX_EVIDENCE).map(rowEvidence)],
    },
  ];
}

function outliersIn(input: TableAuditInput, col: ColumnSummary): AuditFinding[] {
  const present = input.table.rows.flatMap((r, i) => {
    const v = parseNumber(r[col.index] ?? '');
    return v === null ? [] : [{ v, row: i + 1 }];
  });
  if (present.length < MIN_OUTLIER_VALUES) return [];
  const fence = tukeyFence(present.map((p) => p.v), OUTLIER_FENCE);
  // quá nửa cột cùng một giá trị (cột 0/1, cột đếm gần như toàn 0): hàng rào co về một điểm, mọi giá trị khác thành "ngoại lệ"
  if (fence.low === fence.high) return [];
  const outliers = present.filter((p) => p.v < fence.low || p.v > fence.high);
  if (outliers.length === 0) return [];
  return [
    {
      category: 'noise',
      severity: 'warn',
      code: 'outliers',
      params: { column: col.name, count: outliers.length },
      evidence: [columnEvidence(col.name), ...outliers.slice(0, MAX_EVIDENCE).map((o) => rowEvidence(o.row))],
    },
  ];
}

/** Cột gần như toàn số nhưng lẫn vài ô chữ: cả cột bị coi là cột chữ, mô hình không dùng được như số. */
function wordsInNumberColumn(input: TableAuditInput, col: ColumnSummary): AuditFinding[] {
  const present = input.table.rows.flatMap((r, i) => (isMissing(r[col.index] ?? '') ? [] : [{ c: (r[col.index] ?? '').trim(), row: i + 1 }]));
  const words = present.filter((p) => parseNumber(p.c) === null);
  if (present.length === 0 || words.length === 0 || 1 - words.length / present.length < MOSTLY_NUMBER_RATIO) return [];
  return [
    {
      category: 'noise',
      severity: 'error',
      code: 'not-number',
      params: { column: col.name, count: words.length, example: words[0]?.c ?? '' },
      evidence: [columnEvidence(col.name), ...words.slice(0, MAX_EVIDENCE).map((w) => rowEvidence(w.row))],
    },
  ];
}

export function checkCellNoise(input: TableAuditInput): AuditFinding[] {
  return selectedColumns(input).flatMap((col): AuditFinding[] => {
    const isTarget = col.name === input.target;
    const distinct = col.kind === 'numeric' ? col.unique : col.categories.length;
    const constant: AuditFinding[] =
      !isTarget && distinct <= 1 ? [{ category: 'noise', severity: 'warn', code: 'constant', params: { column: col.name }, evidence: [columnEvidence(col.name)] }] : [];
    const kindChecks = col.kind === 'numeric' ? (isTarget ? [] : outliersIn(input, col)) : wordsInNumberColumn(input, col);
    return [...kindChecks, ...constant];
  });
}

/** Cột số nguyên không trùng nhau, tăng (hoặc giảm) dần theo dòng: số thứ tự, không phải đặc điểm. */
function isIndexColumn(table: ParsedTable, col: ColumnSummary): boolean {
  if (col.kind !== 'numeric' || !col.allIntegers || col.missing > 0 || col.unique !== table.rows.length || col.unique < INDEX_MIN_ROWS) return false;
  const values = table.rows.map((r) => parseNumber(r[col.index] ?? '') as number);
  const up = values.every((v, i) => i === 0 || v > (values[i - 1] as number));
  const down = values.every((v, i) => i === 0 || v < (values[i - 1] as number));
  return up || down;
}

export function isIdLike(col: ColumnSummary): boolean {
  if (col.kind !== 'categorical') return false;
  const present = col.categories.reduce((s, c) => s + c.count, 0);
  return col.categories.length > ID_LIKE_MIN_DISTINCT && col.categories.length >= present * ID_LIKE_RATIO;
}

export function checkIdColumns(input: TableAuditInput): AuditFinding[] {
  return selectedColumns(input).flatMap((col): AuditFinding[] => {
    if (col.name === input.target) return [];
    const code = isIndexColumn(input.table, col) ? 'index-column' : isIdLike(col) ? 'id-like' : null;
    return code ? [{ category: 'shortcut', severity: 'warn', code, params: { column: col.name }, evidence: [columnEvidence(col.name)] }] : [];
  });
}
