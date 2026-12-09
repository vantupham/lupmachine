import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatCsv, parseCsv, type ParsedTable } from '@/core/tabular/csv';
import { summarizeColumns, type TaskKind } from '@/core/tabular/columns';
import { prepareData } from '@/core/tabular/prepare';
import { configForTarget } from '@/features/studio/tabular/tabular-config';
import { auditTabular } from './tabular-audit';
import type { AuditReport, CategoryResult } from './types';

const load = (name: string) => readFileSync(join(__dirname, '../../content/tabular', name), 'utf8');
const IRIS = load('iris.csv');
const PENGUINS = load('penguins.csv');

function tableOf(csv: string): ParsedTable {
  const parsed = parseCsv(csv);
  if (!parsed.ok) throw new Error('CSV mẫu không đọc được');
  return parsed.table;
}

function audit(csv: string, target: string, { seed = 1, task }: { seed?: number; task?: TaskKind } = {}): AuditReport {
  const table = tableOf(csv);
  const columns = summarizeColumns(table);
  const base = configForTarget(columns, target);
  if (!base) throw new Error('không có cột cần dự đoán');
  const config = { ...base, seed, task: task ?? base.task };
  const prepared = prepareData(table, columns, config);
  return auditTabular({ table, columns, target, features: config.features, data: prepared.ok ? prepared.data : null });
}

const category = (report: AuditReport, name: CategoryResult['category']) => report.categories.find((c) => c.category === name) as CategoryResult;
const codes = (report: AuditReport) => report.categories.flatMap((c) => c.findings.map((f) => f.code));

/** Sửa bảng iris: mỗi dòng (kèm số thứ tự 0-based) → dòng mới. */
function editIris(change: (row: readonly string[], i: number) => readonly string[] | null, headers?: readonly string[]): string {
  const t = tableOf(IRIS);
  return formatCsv(headers ?? t.headers, t.rows.map((r, i) => change(r, i)).filter((r): r is readonly string[] => r !== null));
}

describe('auditTabular on the clean sample tables', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('iris and penguins have no "error" (seed %i)', (seed) => {
    for (const report of [audit(IRIS, 'Loài', { seed }), audit(PENGUINS, 'Loài', { seed })]) {
      expect(report.verdict).not.toBe('fix-first');
      expect(report.measured).toBe(8);
    }
  });

  test('iris: only the two known borderline flowers are suspected of a wrong label', () => {
    const label = category(audit(IRIS, 'Loài'), 'label');
    expect(label.findings[0]?.params).toMatchObject({ count: 2, row: 84, actual: 'versicolor', suggested: 'virginica' });
  });

  test('penguins: real missing cells (3 %) and fewer Chinstrap than Adelie are reported as "warn"', () => {
    const report = audit(PENGUINS, 'Loài');
    expect(category(report, 'missing')).toMatchObject({ status: 'warn', findings: [{ code: 'missing-cells', params: { count: 11, percent: 3 } }] });
    expect(category(report, 'imbalance').findings[0]?.params).toMatchObject({ smallest: 'Chinstrap', largest: 'Adelie' });
  });

  test('regression: label check is "not measurable" and says why', () => {
    const report = audit(PENGUINS, 'Cân nặng (g)');
    expect(category(report, 'label')).toMatchObject({ status: 'na', skip: { reason: 'regression' } });
    expect(report.verdict).toBe('ready');
  });
});

describe('auditTabular catches planted errors', () => {
  test('10 % flipped labels: most flipped rows are suspected', () => {
    const csv = editIris((r, i) => (i % 10 === 0 ? [...r.slice(0, 4), r[4] === 'setosa' ? 'virginica' : 'setosa'] : r));
    const flipped = new Set(Array.from({ length: 15 }, (_, k) => `row-${k * 10 + 1}`));
    const found = category(audit(csv, 'Loài'), 'label').findings[0];
    expect(found?.params.count).toBeGreaterThanOrEqual(10);
    // bằng chứng là các dòng bị đảo, cùng lắm lẫn một bông giáp ranh vốn có (dòng 84)
    const shown = found?.evidence.filter((e) => e.kind === 'sample').map((e) => (e.kind === 'sample' ? e.id : '')) ?? [];
    expect(shown.filter((id) => !flipped.has(id)).length).toBeLessThanOrEqual(1);
  });

  test('a row-number column is a shortcut', () => {
    const t = tableOf(IRIS);
    const csv = formatCsv(['STT', ...t.headers], t.rows.map((r, i) => [String(i + 1), ...r]));
    expect(category(audit(csv, 'Loài'), 'shortcut').findings).toEqual([expect.objectContaining({ code: 'index-column', params: { column: 'STT' } })]);
  });

  test('a column that copies the answer is a leak, severity error', () => {
    const t = tableOf(IRIS);
    const csv = formatCsv([...t.headers.slice(0, 4), 'Mã loài', 'Loài'], t.rows.map((r) => [...r.slice(0, 4), `L-${r[4]}`, r[4] as string]));
    const report = audit(csv, 'Loài');
    expect(category(report, 'leak').findings).toEqual([expect.objectContaining({ code: 'answer-column', severity: 'error', params: { column: 'Mã loài', percent: 100 } })]);
    expect(report.verdict).toBe('fix-first');
  });

  test('copied rows falling into both splits: leak with train/test pairs as evidence', () => {
    const t = tableOf(IRIS);
    const leak = category(audit(formatCsv(t.headers, [...t.rows, ...t.rows.slice(0, 40)]), 'Loài'), 'leak');
    expect(leak.status).toBe('error');
    expect(leak.findings[0]?.evidence[0]?.kind).toBe('pair');
  });

  test('missing cells: warn under 30 % of rows, error from 30 %', () => {
    const some = editIris((r, i) => (i % 5 === 0 ? ['', ...r.slice(1)] : r));
    expect(category(audit(some, 'Loài'), 'missing').findings[0]).toMatchObject({ code: 'missing-cells', severity: 'warn', params: { count: 30, percent: 20 } });
    const many = editIris((r, i) => (i % 5 < 2 ? ['', ...r.slice(1)] : r));
    expect(category(audit(many, 'Loài'), 'missing').status).toBe('error');
  });

  test('a far outlier in a number column', () => {
    const csv = editIris((r, i) => (i === 7 ? ['51', ...r.slice(1)] : r));
    expect(category(audit(csv, 'Loài'), 'noise').findings).toEqual([
      expect.objectContaining({ code: 'outliers', params: { column: 'Dài đài hoa (cm)', count: 1 }, evidence: [{ kind: 'column', name: 'Dài đài hoa (cm)' }, { kind: 'sample', id: 'row-8' }] }),
    ]);
  });

  test('a typo word in a number column is an error and the rest is still measured from the raw table', () => {
    const report = audit(editIris((r, i) => (i === 9 ? ['5,1x', ...r.slice(1)] : r)), 'Loài');
    expect(category(report, 'noise').findings[0]).toMatchObject({ code: 'not-number', severity: 'error', params: { example: '5,1x', count: 1 } });
    expect(category(report, 'label')).toMatchObject({ status: 'na', skip: { reason: 'not-prepared' } });
    expect(report.measured).toBe(3);
    expect(report.verdict).toBe('fix-first');
  });

  test('a class 6 times smaller than another: imbalance error', () => {
    const csv = editIris((r, i) => (r[4] !== 'setosa' || i < 8 ? r : null));
    expect(category(audit(csv, 'Loài'), 'imbalance')).toMatchObject({ status: 'error' });
  });

  test('a constant column and a rare category value', () => {
    const t = tableOf(IRIS);
    const csv = formatCsv([...t.headers.slice(0, 4), 'Vườn', 'Màu', 'Loài'], t.rows.map((r, i) => [...r.slice(0, 4), 'A', i < 3 ? 'trắng' : 'tím', r[4] as string]));
    const report = audit(csv, 'Loài');
    expect(codes(report)).toEqual(expect.arrayContaining(['constant', 'rare-category']));
    expect(category(report, 'coverage').findings[0]?.params).toMatchObject({ column: 'Màu', values: 'trắng' });
  });

  test('regression target piled into a narrow range', () => {
    const t = tableOf(IRIS);
    const csv = formatCsv(['x', 'y'], t.rows.map((r, i) => [r[0] as string, String(i < 140 ? 10 + (i % 10) / 10 : 100 + i)]));
    expect(category(audit(csv, 'y', { task: 'regression' }), 'imbalance').findings[0]?.code).toBe('target-skew');
  });

  test('a 0/1 flag column that is mostly 0 is not full of "outliers"', () => {
    const t = tableOf(IRIS);
    const csv = formatCsv(['Cờ', ...t.headers], t.rows.map((r, i) => [i % 10 === 0 ? '1' : '0', ...r]));
    expect(codes(audit(csv, 'Loài'))).not.toContain('outliers');
  });
});

describe('auditTabular does not over-report on clean data', () => {
  test('with only two feature columns, repeated values across the splits are at most "warn"', () => {
    const t = tableOf(IRIS);
    const csv = formatCsv(t.headers.slice(2), t.rows.map((r) => r.slice(2)));
    for (const seed of [1, 2, 3, 4, 5]) expect(category(audit(csv, 'Loài', { seed }), 'leak').status).not.toBe('error');
  });

  test('"5" and "5.0" count as the same value when looking for copied rows', () => {
    const t = tableOf(IRIS);
    const copies = t.rows.slice(0, 40).map((r) => [...r.slice(0, 4).map((c) => (c.includes('.') ? c : `${c}.0`)), r[4] as string]);
    const leak = category(audit(formatCsv(t.headers, [...t.rows, ...copies]), 'Loài'), 'leak');
    expect(leak.findings[0]?.code).toBe('duplicate-across');
  });

  test('a text column with almost one value per row is not scored as giving away the answer (that is memorising)', () => {
    const t = tableOf(IRIS);
    const rows = t.rows.filter((_, i) => i % 10 < 2); // 30 dòng, 20 giá trị khác nhau trong cột "Mã"
    const csv = formatCsv([...t.headers.slice(0, 4), 'Mã', 'Loài'], rows.map((r, i) => [...r.slice(0, 4), `M${Math.floor((i * 2) / 3)}`, r[4] as string]));
    expect(codes(audit(csv, 'Loài'))).not.toContain('answer-column');
  });
});
