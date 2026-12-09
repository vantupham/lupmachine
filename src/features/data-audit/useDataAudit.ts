import { useRef, useState } from 'react';
import type { AuditReport } from '@/core/data-audit/types';
import { getErrorMessage } from '@/ui/error-message';

export interface DataAuditState {
  readonly report: AuditReport | null;
  /** Dữ liệu đã đổi sau lần phân tích gần nhất. */
  readonly isStale: boolean;
  readonly error: string | null;
  /** Tăng mỗi lần phân tích: để các nhóm mở / đóng lại theo kết quả mới. */
  readonly runId: number;
  /** Đang phân tích (phép phân tích cần chuẩn bị trước, ví dụ trích đặc trưng ảnh). */
  readonly isRunning: boolean;
  readonly run: (compute: AuditCompute) => void;
}

/** Phép phân tích: chạy ngay, hoặc trả về Promise khi cần chuẩn bị trước. */
export type AuditCompute = () => AuditReport | Promise<AuditReport>;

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
  const [isRunning, setIsRunning] = useState(false);
  // khối làm nhanh và bước 1 dùng chung một phiếu: bấm lần nữa khi đang chạy thì bỏ qua, không chạy chồng
  const isRunningRef = useRef(false);
  const finish = (atRun: readonly unknown[], report: AuditReport | null, error: string | null) =>
    setSnapshot((prev) => ({ runId: prev.runId + 1, report, deps: atRun, error }));
  const run = (compute: AuditCompute) => {
    // gắn phiếu với dữ liệu LÚC BẤM: dữ liệu đổi trong lúc chuẩn bị thì phiếu ra đã là phiếu cũ
    const atRun = deps;
    if (isRunningRef.current) return;
    try {
      const result = compute();
      if (!(result instanceof Promise)) return finish(atRun, result, null);
      isRunningRef.current = true;
      setIsRunning(true);
      result.then(
        (report) => finish(atRun, report, null),
        (err: unknown) => finish(atRun, null, getErrorMessage(err)),
      ).finally(() => {
        isRunningRef.current = false;
        setIsRunning(false);
      });
    } catch (err: unknown) {
      finish(atRun, null, getErrorMessage(err));
    }
  };
  return {
    report: snapshot.report,
    isStale: snapshot.report !== null && !sameDeps(snapshot.deps, deps),
    error: snapshot.error,
    runId: snapshot.runId,
    isRunning,
    run,
  };
}
