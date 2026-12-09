import {
  AUDIT_CATEGORIES,
  type AuditCategory,
  type AuditFinding,
  type AuditReport,
  type AuditSkip,
  type AuditVerdict,
  type CategoryResult,
  type CategoryStatus,
} from './types';

/** "Sẵn sàng" cho phép tối đa ngần này điều "Cần xem". */
export const READY_MAX_WARNINGS = 1;

function statusOf(findings: readonly AuditFinding[], skip: AuditSkip | null): CategoryStatus {
  if (findings.some((f) => f.severity === 'error')) return 'error';
  if (findings.length > 0) return 'warn';
  return skip ? 'na' : 'ok';
}

export function verdictOf(findings: readonly AuditFinding[]): AuditVerdict {
  if (findings.some((f) => f.severity === 'error')) return 'fix-first';
  return findings.length > READY_MAX_WARNINGS ? 'fix-soon' : 'ready';
}

/**
 * Gom các phát hiện và các nhóm chưa đo được thành phiếu theo đúng thứ tự 8 nhóm.
 * Nhóm đã có phát hiện thì không còn "chưa đo được" (ít nhất một phần đã đo).
 */
export function buildReport(findings: readonly AuditFinding[], skips: readonly AuditSkip[]): AuditReport {
  const categories: CategoryResult[] = AUDIT_CATEGORIES.map((category: AuditCategory) => {
    const own = findings.filter((f) => f.category === category);
    const skip = own.length > 0 ? null : (skips.find((s) => s.category === category) ?? null);
    return { category, status: statusOf(own, skip), findings: own, skip };
  });
  return {
    verdict: verdictOf(findings),
    categories,
    measured: categories.filter((c) => c.status !== 'na').length,
  };
}
