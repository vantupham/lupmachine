import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { auditTabular } from '@/core/data-audit/tabular-audit';
import type { AuditEvidence } from '@/core/data-audit/types';
import type { ColumnSummary } from '@/core/tabular/columns';
import { formatCsv, type ParsedTable } from '@/core/tabular/csv';
import type { PreparedData } from '@/core/tabular/prepare';
import { DataAuditPanel } from '@/features/data-audit/DataAuditPanel';
import type { DataAuditState } from '@/features/data-audit/useDataAudit';
import type { TabularConfig } from '@/storage/schemas/tabular';
import { getErrorMessage } from '@/ui/error-message';
import { RotateCcw, Trash2 } from '@/ui/icons';
import { toggleFeature } from './tabular-config';

interface TabularDataAuditProps {
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  readonly parsed: ParsedTable | null;
  readonly columns: readonly ColumnSummary[];
  readonly config: TabularConfig | null;
  readonly data: PreparedData | null;
  readonly onConfigChange: (config: TabularConfig) => void;
  /** Lưu bảng đã sửa (giữ cài đặt nếu còn hợp lệ). */
  readonly onEdit: (csv: string) => Promise<void>;
}

interface Deleted {
  readonly row: number;
  /** Bảng trước khi xóa (để hoàn tác). */
  readonly previous: string;
  /** Bảng ngay sau khi xóa: bảng đã bị sửa chỗ khác thì không cho hoàn tác (tránh xóa mất sửa đổi mới). */
  readonly after: string;
}

const rowNumberOf = (id: string) => Number(id.replace('row-', ''));

/** "Phân tích lỗi" cho Studio bảng số: bằng chứng là dòng, cặp dòng, cột; sửa bằng bỏ cột hoặc xóa dòng. */
export function TabularDataAudit({ idPrefix, audit, parsed, columns, config, data, onConfigChange, onEdit }: TabularDataAuditProps) {
  const { t } = useTranslation();
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const currentCsv = useMemo(() => (parsed ? formatCsv(parsed.headers, parsed.rows) : ''), [parsed]);
  // Phiếu cũ: số dòng trong bằng chứng không còn khớp bảng hiện tại, nên không xem trước ô và không cho xóa.
  const canAct = !audit.isStale && !isSaving;
  const undoable = deleted !== null && deleted.after === currentCsv ? deleted : null;

  const compute = parsed && config ? () => auditTabular({ table: parsed, columns, target: config.target, features: config.features, data }) : null;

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

  const shownColumns = config ? [...config.features.filter((f) => f !== config.target), config.target] : [];
  const cellsOf = (row: number) => {
    if (audit.isStale) return '';
    const cells = parsed?.rows[row - 1] ?? [];
    return shownColumns.map((name) => cells[parsed?.headers.indexOf(name) ?? -1] ?? '').map((c) => (c.trim() === '' ? '—' : c.trim())).join(' · ');
  };
  const deleteButton = (row: number) =>
    canAct && (
      <button type="button" className="inline-flex items-center gap-1 text-danger hover:underline" onClick={() => deleteRow(row)}>
        <Trash2 /> {t('dataAudit.tabular.deleteRow', { row })}
      </button>
    );

  const renderEvidence = (e: AuditEvidence) => {
    if (e.kind === 'column') {
      const canDrop = config !== null && e.name !== config.target && config.features.includes(e.name);
      return (
        <>
          <span className="rounded bg-surface px-1 font-mono">{t('dataAudit.tabular.column', { name: e.name })}</span>
          {canDrop && canAct && (
            <button type="button" className="text-primary hover:underline" onClick={() => onConfigChange(toggleFeature(config, e.name))}>
              {t('dataAudit.tabular.dropColumn')}
            </button>
          )}
        </>
      );
    }
    if (e.kind === 'pair') {
      const [a, b] = [rowNumberOf(e.a), rowNumberOf(e.b)];
      return (
        <>
          <span>{t('dataAudit.tabular.pair', { a, b })}</span>
          <span className="font-mono text-muted">{cellsOf(b)}</span>
          {deleteButton(b)}
        </>
      );
    }
    const row = rowNumberOf(e.id);
    return (
      <>
        <span className="font-medium">{t('dataAudit.tabular.row', { row })}</span>
        <span className="font-mono text-muted">{cellsOf(row)}</span>
        {deleteButton(row)}
      </>
    );
  };

  const notice = (
    <>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div role="status" className="text-sm">
        {undoable && (
          <p className="flex flex-wrap items-center gap-2">
            {t('dataAudit.tabular.deleted', { row: undoable.row })}
            <button type="button" disabled={isSaving} className="inline-flex items-center gap-1 text-primary hover:underline" onClick={() => void save(undoable.previous, null)}>
              <RotateCcw /> {t('dataAudit.tabular.undo')}
            </button>
          </p>
        )}
      </div>
    </>
  );

  return <DataAuditPanel idPrefix={idPrefix} audit={audit} compute={compute} renderEvidence={renderEvidence} notice={notice} />;
}
