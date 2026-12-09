import { buildReport, verdictOf } from './report';
import type { AuditFinding } from './types';

const finding = (category: AuditFinding['category'], severity: AuditFinding['severity'], code = 'x'): AuditFinding => ({
  category,
  severity,
  code,
  params: {},
  evidence: [],
});

describe('buildReport', () => {
  test('lists the 8 groups in display order, all ok when nothing found', () => {
    const report = buildReport([], []);
    expect(report.categories.map((c) => c.category)).toEqual(['missing', 'noise', 'label', 'imbalance', 'coverage', 'shift', 'shortcut', 'leak']);
    expect(report.categories.every((c) => c.status === 'ok')).toBe(true);
    expect(report.measured).toBe(8);
    expect(report.verdict).toBe('ready');
  });

  test('a group with an error finding is error even if it also has warnings', () => {
    const report = buildReport([finding('leak', 'warn', 'a'), finding('leak', 'error', 'b')], []);
    const leak = report.categories.find((c) => c.category === 'leak');
    expect(leak?.status).toBe('error');
    expect(leak?.findings.map((f) => f.code)).toEqual(['a', 'b']);
  });

  test('a skipped group without findings is "na" and is not counted as measured', () => {
    const report = buildReport([], [{ category: 'label', reason: 'regression' }]);
    const label = report.categories.find((c) => c.category === 'label');
    expect(label).toMatchObject({ status: 'na', skip: { reason: 'regression' } });
    expect(report.measured).toBe(7);
  });

  test('findings win over a skip for the same group', () => {
    const report = buildReport([finding('coverage', 'warn')], [{ category: 'coverage', reason: 'small' }]);
    expect(report.categories.find((c) => c.category === 'coverage')).toMatchObject({ status: 'warn', skip: null });
  });
});

describe('verdictOf', () => {
  test('ready with at most one warning', () => {
    expect(verdictOf([])).toBe('ready');
    expect(verdictOf([finding('noise', 'warn')])).toBe('ready');
  });

  test('fix-soon with two or more warnings', () => {
    expect(verdictOf([finding('noise', 'warn'), finding('shift', 'warn')])).toBe('fix-soon');
  });

  test('fix-first with any error', () => {
    expect(verdictOf([finding('leak', 'error')])).toBe('fix-first');
  });
});
