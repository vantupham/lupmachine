import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatCsv, parseCsv, type ParsedTable } from '@/core/tabular/csv';
import { prepareText } from '@/core/text/text-model';
import { examplesFrom, initialTextConfig } from '@/features/studio/text/text-config';
import { auditText } from './text-audit';
import type { AuditReport, CategoryResult } from './types';

const load = (name: string) => readFileSync(join(__dirname, '../../content/text', name), 'utf8');
const CANTEEN = load('can-tin.csv');
const TOPICS = load('chu-de.csv');

function tableOf(csv: string): ParsedTable {
  const parsed = parseCsv(csv);
  if (!parsed.ok) throw new Error('CSV mẫu không đọc được');
  return parsed.table;
}

function audit(csv: string, seed = 1): AuditReport {
  const table = tableOf(csv);
  const config = initialTextConfig(table);
  if (!config) throw new Error('không có cột câu');
  const examples = examplesFrom(table, config);
  const prepared = prepareText(examples, { testRatio: 0.2, seed, maxN: 1 });
  return auditText({ examples, data: prepared.ok ? prepared.data : null });
}

const category = (report: AuditReport, name: CategoryResult['category']) => report.categories.find((c) => c.category === name) as CategoryResult;
const codes = (report: AuditReport) => report.categories.flatMap((c) => c.findings.map((f) => f.code));

/** Bảng căng tin (cột nhãn, cột câu) đã sửa. */
function canteen(change: (rows: readonly (readonly string[])[]) => readonly (readonly string[])[]): string {
  const t = tableOf(CANTEEN);
  return formatCsv(t.headers, change(t.rows));
}

describe('auditText on the clean sample sets', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('canteen and topics are "ready" with nothing to look at (seed %i)', (seed) => {
    for (const report of [audit(CANTEEN, seed), audit(TOPICS, seed)]) {
      expect(report.verdict).toBe('ready');
      expect(codes(report)).toEqual([]);
      expect(report.measured).toBe(8);
    }
  });
});

describe('auditText catches planted errors', () => {
  test('copied sentences: repeated in the same split, and a leak (error) across the splits', () => {
    const report = audit(canteen((rows) => [...rows, ...rows.slice(0, 15)]));
    expect(category(report, 'noise').findings.map((f) => f.code)).toEqual(['repeated']);
    expect(category(report, 'leak')).toMatchObject({ status: 'error', findings: [{ code: 'duplicate-across' }] });
  });

  test('a sentence copied with one extra word is a near copy', () => {
    const report = audit(canteen((rows) => [...rows, ...rows.slice(0, 20).map((r) => [r[0] as string, `${r[1]} lắm`])]));
    expect(category(report, 'leak').findings[0]).toMatchObject({ code: 'near-copy-across', severity: 'warn' });
    expect(category(report, 'leak').findings[0]?.evidence[0]?.kind).toBe('pair');
  });

  test('the label written inside every sentence of a class', () => {
    const report = audit(canteen((rows) => rows.map((r) => (r[0] === 'khen' ? [r[0], `Khen: ${r[1]}`] : r))));
    expect(category(report, 'shortcut').findings[0]).toMatchObject({ code: 'label-in-text', params: { word: 'khen', name: 'khen', percent: 100 } });
  });

  test('a class written from one template: samey, one-class word, near copies', () => {
    const report = audit(canteen((rows) => rows.map((r, i) => (r[0] === 'khen' ? [r[0], `Em thấy căng tin tốt số ${i}`] : r))));
    expect(category(report, 'coverage').findings[0]).toMatchObject({ code: 'samey-class', params: { name: 'khen' } });
    expect(category(report, 'shortcut').findings[0]).toMatchObject({ code: 'only-word', params: { name: 'khen' } });
  });

  test('empty rows, a too-short sentence and a sentence without letters', () => {
    const report = audit(canteen((rows) => [...rows, ['khen', ''], ['', 'Ngon'], ['chê', ':( :('], ['khen', 'Ok']]));
    expect(category(report, 'missing').findings[0]).toMatchObject({ code: 'empty-rows', params: { count: 2 }, evidence: [{ id: 'row-81' }, { id: 'row-82' }] });
    expect(category(report, 'noise').findings.map((f) => f.code)).toEqual(['short-sentences', 'no-letters']);
  });

  test('the same sentence with two labels is a label conflict', () => {
    const report = audit(canteen((rows) => [...rows, ['chê', rows[0]?.[1] as string]]));
    expect(category(report, 'label').findings[0]).toMatchObject({ code: 'conflict', params: { count: 1, labels: 'khen / chê' } });
  });

  test('too few sentences to split: only the table checks run', () => {
    const report = audit('nhãn,văn bản\nkhen,Ngon quá đi thôi\nchê,Dở quá đi thôi\n,Câu này không có nhãn');
    expect(report.measured).toBe(2);
    expect(category(report, 'label')).toMatchObject({ status: 'na', skip: { reason: 'not-prepared' } });
    expect(category(report, 'missing').findings[0]?.code).toBe('empty-rows');
  });
});

describe('auditText edge cases', () => {
  test('sentences with no syllables (only emoji or punctuation) are not compared as duplicates', () => {
    const icons = ['😀', '😡', '!!!', '???'];
    const report = audit(canteen((rows) => [...rows, ...Array.from({ length: 24 }, (_, i) => [i % 2 === 0 ? 'khen' : 'chê', icons[i % icons.length] as string])]));
    expect(codes(report)).toContain('no-letters');
    expect(codes(report)).not.toContain('conflict');
    expect(codes(report)).not.toContain('repeated');
    expect(codes(report)).not.toContain('duplicate-across');
  });

  test('a 5000-sentence table is audited in a few seconds', () => {
    const words = Array.from({ length: 3000 }, (_, i) => `từ${i}`);
    const rows = Array.from({ length: 5000 }, (_, i) => [i % 2 === 0 ? 'khen' : 'chê', Array.from({ length: 8 }, (_, j) => words[(i * 7 + j * 131) % words.length]).join(' ')]);
    const csv = formatCsv(['nhãn', 'văn bản'], rows);
    const started = performance.now();
    const report = audit(csv);
    expect(report.measured).toBe(8);
    expect(performance.now() - started).toBeLessThan(8000);
  });
});
