/**
 * Phiếu sức khỏe dữ liệu ("Phân tích lỗi" ở bước 1): 8 nhóm lỗi, mỗi nhóm một trạng thái,
 * kèm bằng chứng cụ thể để học sinh xem và sửa.
 */

/** Thứ tự hiển thị trên phiếu. */
export const AUDIT_CATEGORIES = ['missing', 'noise', 'label', 'imbalance', 'coverage', 'shift', 'shortcut', 'leak'] as const;
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

/** Mức của một phát hiện: "Cần xem" hoặc "Lỗi nặng". */
export type FindingSeverity = 'warn' | 'error';
/** Trạng thái của cả nhóm: Tốt · Cần xem · Lỗi nặng · Chưa đo được. */
export type CategoryStatus = 'ok' | FindingSeverity | 'na';

/** Bằng chứng: một mẫu (theo id của Studio), một cặp mẫu, hoặc một cột của bảng. */
export type AuditEvidence =
  | { readonly kind: 'sample'; readonly id: string }
  | { readonly kind: 'pair'; readonly a: string; readonly b: string }
  | { readonly kind: 'column'; readonly name: string };

export type AuditParams = Readonly<Record<string, string | number>>;

export interface AuditFinding {
  readonly category: AuditCategory;
  readonly severity: FindingSeverity;
  /** Khóa lời giải thích: dataAudit.findings.<code>. */
  readonly code: string;
  readonly params: AuditParams;
  readonly evidence: readonly AuditEvidence[];
}

/** Một nhóm chưa đo được, và vì sao (khóa dataAudit.na.<reason>). */
export interface AuditSkip {
  readonly category: AuditCategory;
  readonly reason: string;
  readonly params?: AuditParams;
}

export interface CategoryResult {
  readonly category: AuditCategory;
  readonly status: CategoryStatus;
  readonly findings: readonly AuditFinding[];
  readonly skip: AuditSkip | null;
}

/** Sẵn sàng · Dùng được, nên sửa · Cần sửa trước khi dạy máy. */
export type AuditVerdict = 'ready' | 'fix-soon' | 'fix-first';

export interface AuditReport {
  readonly verdict: AuditVerdict;
  readonly categories: readonly CategoryResult[];
  /** Số nhóm đo được (trên 8). */
  readonly measured: number;
}
