import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCsv, type ParsedTable } from '@/core/tabular/csv';
import { getErrorMessage } from '@/ui/error-message';
import { RotateCcw, Trash2 } from '@/ui/icons';

interface Deleted {
  readonly row: number;
  /** Bảng trước khi xóa (để hoàn tác). */
  readonly previous: string;
  /** Bảng ngay sau khi xóa: bảng đã bị sửa chỗ khác thì không cho hoàn tác (tránh xóa mất sửa đổi mới). */
  readonly after: string;
}

export interface CsvRowDelete {
  /** Được sửa: phiếu còn mới (số dòng trong bằng chứng khớp bảng) và không đang lưu. */
  readonly canAct: boolean;
  /** Nút "Xóa dòng n" (null khi không được sửa). */
  readonly deleteButton: (row: number) => ReactNode;
  /** Lỗi lưu và dòng "Đã xóa dòng n. Hoàn tác" (vùng thông báo luôn có sẵn để trình đọc màn hình đọc được). */
  readonly notice: ReactNode;
}

interface CsvRowDeleteOptions {
  readonly parsed: ParsedTable | null;
  readonly isStale: boolean;
  readonly onEdit: (csv: string) => Promise<void>;
  /** Khóa i18n cho chữ của từng Studio, ví dụ dataAudit.tabular (dòng) hay dataAudit.text (câu). */
  readonly keyPrefix: string;
}

/** Xóa một dòng của bảng CSV từ bằng chứng của phiếu phân tích lỗi, có hoàn tác. */
export function useCsvRowDelete({ parsed, isStale, onEdit, keyPrefix }: CsvRowDeleteOptions): CsvRowDelete {
  const { t } = useTranslation();
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const currentCsv = useMemo(() => (parsed ? formatCsv(parsed.headers, parsed.rows) : ''), [parsed]);
  const canAct = !isStale && !isSaving;
  const undoable = deleted !== null && deleted.after === currentCsv ? deleted : null;

  const save = async (csv: string, next: Deleted | null) => {
    setError(null);
    setIsSaving(true);
    try {
      await onEdit(csv);
      setDeleted(next);
    } catch (err: unknown) {
      setError(t('tabular.saveError', { message: getErrorMessage(err) }));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteRow = (row: number) => {
    if (!parsed || !canAct || row < 1 || row > parsed.rows.length) return;
    const after = formatCsv(parsed.headers, parsed.rows.filter((_, i) => i !== row - 1));
    void save(after, { row, previous: currentCsv, after });
  };

  const deleteButton = (row: number) =>
    canAct ? (
      <button type="button" className="inline-flex items-center gap-1 text-danger hover:underline" onClick={() => deleteRow(row)}>
        <Trash2 /> {t(`${keyPrefix}.deleteRow`, { row })}
      </button>
    ) : null;

  const notice = (
    <>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div role="status" className="text-sm">
        {undoable && (
          <p className="flex flex-wrap items-center gap-2">
            {t(`${keyPrefix}.deleted`, { row: undoable.row })}
            <button type="button" disabled={isSaving} className="inline-flex items-center gap-1 text-primary hover:underline" onClick={() => void save(undoable.previous, null)}>
              <RotateCcw /> {t('dataAudit.tabular.undo')}
            </button>
          </p>
        )}
      </div>
    </>
  );

  return { canAct, deleteButton, notice };
}

/** Số dòng trong id bằng chứng "row-12". */
export const rowNumberOf = (id: string): number => Number(id.replace('row-', ''));
