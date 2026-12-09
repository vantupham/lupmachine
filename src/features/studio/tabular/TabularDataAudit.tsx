import { useTranslation } from 'react-i18next';
import { auditTabular } from '@/core/data-audit/tabular-audit';
import type { AuditEvidence } from '@/core/data-audit/types';
import type { ColumnSummary } from '@/core/tabular/columns';
import type { ParsedTable } from '@/core/tabular/csv';
import type { PreparedData } from '@/core/tabular/prepare';
import { DataAuditPanel } from '@/features/data-audit/DataAuditPanel';
import type { DataAuditState } from '@/features/data-audit/useDataAudit';
import type { TabularConfig } from '@/storage/schemas/tabular';
import { rowNumberOf, useCsvRowDelete } from '@/features/data-audit/useCsvRowDelete';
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

/** "Phân tích lỗi" cho Studio bảng số: bằng chứng là dòng, cặp dòng, cột; sửa bằng bỏ cột hoặc xóa dòng. */
export function TabularDataAudit({ idPrefix, audit, parsed, columns, config, data, onConfigChange, onEdit }: TabularDataAuditProps) {
  const { t } = useTranslation();
  const { canAct, deleteButton, notice } = useCsvRowDelete({ parsed, isStale: audit.isStale, onEdit, keyPrefix: 'dataAudit.tabular' });

  const compute = parsed && config ? () => auditTabular({ table: parsed, columns, target: config.target, features: config.features, data }) : null;

  const shownColumns = config ? [...config.features.filter((f) => f !== config.target), config.target] : [];
  const cellsOf = (row: number) => {
    if (audit.isStale) return '';
    const cells = parsed?.rows[row - 1] ?? [];
    return shownColumns.map((name) => cells[parsed?.headers.indexOf(name) ?? -1] ?? '').map((c) => (c.trim() === '' ? '—' : c.trim())).join(' · ');
  };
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

  return <DataAuditPanel idPrefix={idPrefix} audit={audit} compute={compute} renderEvidence={renderEvidence} notice={notice} />;
}
