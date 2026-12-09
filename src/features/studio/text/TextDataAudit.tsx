import { useTranslation } from 'react-i18next';
import { auditText } from '@/core/data-audit/text-audit';
import type { AuditEvidence } from '@/core/data-audit/types';
import type { ParsedTable } from '@/core/tabular/csv';
import type { TextData, TextExample } from '@/core/text/text-model';
import { DataAuditPanel } from '@/features/data-audit/DataAuditPanel';
import { rowNumberOf, useCsvRowDelete } from '@/features/data-audit/useCsvRowDelete';
import type { DataAuditState } from '@/features/data-audit/useDataAudit';

const TEXT_CONTEXTS = ['text'] as const;

interface TextDataAuditProps {
  readonly idPrefix: string;
  readonly audit: DataAuditState;
  readonly parsed: ParsedTable | null;
  /** Mọi dòng của bảng theo thứ tự (câu n là examples[n − 1]). */
  readonly examples: readonly TextExample[];
  readonly data: TextData | null;
  /** Lưu bảng câu đã sửa (giữ cài đặt nếu còn hợp lệ). */
  readonly onEdit: (csv: string) => Promise<void>;
}

/** "Phân tích lỗi" cho Studio văn bản: bằng chứng là câu (kèm nhãn) hoặc cặp câu; sửa bằng xóa câu. */
export function TextDataAudit({ idPrefix, audit, parsed, examples, data, onEdit }: TextDataAuditProps) {
  const { t } = useTranslation();
  const { deleteButton, notice } = useCsvRowDelete({ parsed, isStale: audit.isStale, onEdit, keyPrefix: 'dataAudit.text' });
  const compute = parsed && examples.length > 0 ? () => auditText({ examples, data }) : null;

  /** Câu và nhãn của dòng n; phiếu cũ thì không xem trước (số dòng không còn khớp). */
  const sentence = (row: number) => {
    const example = examples[row - 1];
    if (audit.isStale || !example) return null;
    const label = example.label.trim();
    return (
      <span className="min-w-0">
        <q>{example.text.trim() || t('dataAudit.text.empty')}</q>
        {label && <span className="ml-1 text-muted">({label})</span>}
      </span>
    );
  };

  const renderEvidence = (e: AuditEvidence) => {
    if (e.kind === 'pair') {
      const [a, b] = [rowNumberOf(e.a), rowNumberOf(e.b)];
      return (
        <>
          <span className="font-medium">{t('dataAudit.text.pair', { a, b })}</span>
          {sentence(b)}
          {deleteButton(b)}
        </>
      );
    }
    if (e.kind === 'column') return null;
    const row = rowNumberOf(e.id);
    return (
      <>
        <span className="font-medium">{t('dataAudit.text.row', { row })}</span>
        {sentence(row)}
        {deleteButton(row)}
      </>
    );
  };

  return <DataAuditPanel idPrefix={idPrefix} audit={audit} compute={compute} renderEvidence={renderEvidence} contexts={TEXT_CONTEXTS} notice={notice} />;
}
