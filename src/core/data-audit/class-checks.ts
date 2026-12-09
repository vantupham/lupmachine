/**
 * Kiểm tra theo lớp, dùng chung cho mọi loại dự án phân loại: số mẫu, mất cân bằng, số mẫu Kiểm tra.
 * Lời giải thích dùng chữ "mẫu" chung (dataAudit.findings.*), Studio nào cũng hiểu.
 */
import { countLabels } from './stats';
import type { AuditCategory, AuditEvidence, AuditFinding, AuditParams, FindingSeverity } from './types';

export const SMALL_DATA = 30;
/** Lớp có ít hơn chừng này mẫu là quá ít. */
export const MIN_PER_CLASS = 5;
export const IMBALANCE_WARN = 0.5;
export const IMBALANCE_ERROR = 0.2;
export const MIN_TEST_PER_CLASS = 2;

export function finding(
  category: AuditCategory,
  code: string,
  params: AuditParams,
  evidence: readonly AuditEvidence[] = [],
  severity: FindingSeverity = 'warn',
): AuditFinding {
  return { category, severity, code, params, evidence };
}

/** Quá ít mẫu dùng được, và lớp quá ít mẫu (nhóm "Thiếu dữ liệu"). */
export function amountFindings(labels: readonly number[], classNames: readonly string[]): AuditFinding[] {
  const small = labels.length < SMALL_DATA ? [finding('missing', 'small-data', { count: labels.length, minimum: SMALL_DATA })] : [];
  const few = countLabels(labels, classNames.length).flatMap((count, k) =>
    count < MIN_PER_CLASS ? [finding('missing', 'few-per-class', { name: classNames[k] ?? '', count, minimum: MIN_PER_CLASS })] : [],
  );
  return [...small, ...few];
}

/** Lớp ít nhất so với lớp đông nhất. */
export function imbalanceFindings(labels: readonly number[], classNames: readonly string[]): AuditFinding[] {
  const counts = countLabels(labels, classNames.length);
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const ratio = max === 0 ? 1 : min / max;
  if (ratio >= IMBALANCE_WARN) return [];
  const params = { smallest: classNames[counts.indexOf(min)] ?? '', smallestCount: min, largest: classNames[counts.indexOf(max)] ?? '', largestCount: max };
  return [finding('imbalance', 'imbalance', params, [], ratio < IMBALANCE_ERROR ? 'error' : 'warn')];
}

/** Lớp có quá ít mẫu Kiểm tra: điểm của lớp đó chưa đáng tin (nhóm "Thiếu đại diện"). */
export function thinTestFindings(testLabels: readonly number[], classNames: readonly string[]): AuditFinding[] {
  return countLabels(testLabels, classNames.length).flatMap((count, k) =>
    count < MIN_TEST_PER_CLASS ? [finding('coverage', 'few-test-per-class', { name: classNames[k] ?? '', count, minimum: MIN_TEST_PER_CLASS })] : [],
  );
}
