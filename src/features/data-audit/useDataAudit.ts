import { useState } from 'react';
import type { AuditReport } from '@/core/data-audit/types';
import { getErrorMessage } from '@/ui/error-message';

export interface DataAuditState {
  readonly report: AuditReport | null;
  /** Dữ liệu đã đổi sau lần phân tích gần nhất. */
  readonly isStale: boolean;
  readonly error: string | null;
  /** Tăng mỗi lần phân tích: để các nhóm mở / đóng lại theo kết quả mới. */
  readonly runId: number;
  readonly run: (compute: () => AuditReport) => void;
}

interface Snapshot {
  readonly runId: number;
  readonly report: AuditReport | null;
  readonly deps: readonly unknown[];
  readonly error: string | null;
}

const sameDeps = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

/**
 * Giữ phiếu phân tích lỗi gần nhất, gắn với dữ liệu lúc phân tích (`deps`, so từng phần tử).
 * Dữ liệu đổi thì phiếu cũ vẫn hiện nhưng đánh dấu cũ: không tự chạy lại, để học sinh so trước / sau.
 * Đặt ở trang dự án để khối làm nhanh và bước 1 dùng chung một kết quả.
 */
export function useDataAudit(deps: readonly unknown[]): DataAuditState {
  const [snapshot, setSnapshot] = useState<Snapshot>({ runId: 0, report: null, deps: [], error: null });
  const run = (compute: () => AuditReport) => {
    try {
      const report = compute();
      setSnapshot((prev) => ({ runId: prev.runId + 1, report, deps, error: null }));
    } catch (err: unknown) {
      setSnapshot((prev) => ({ runId: prev.runId + 1, report: null, deps, error: getErrorMessage(err) }));
    }
  };
  return {
    report: snapshot.report,
    isStale: snapshot.report !== null && !sameDeps(snapshot.deps, deps),
    error: snapshot.error,
    runId: snapshot.runId,
    run,
  };
}
