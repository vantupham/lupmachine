import { formatCsv, type ParsedTable } from '@/core/tabular/csv';

/** Đổi mọi ô của cột `column` có giá trị `from` (bỏ khoảng trắng hai đầu) thành `to`; trả về CSV mới. */
export function renameValue(table: ParsedTable, column: string, from: string, to: string): string {
  const index = table.headers.indexOf(column);
  const next = to.replace(/\s+/g, ' ').trim();
  const rows = table.rows.map((r) => (index >= 0 && r[index]?.trim() === from ? r.map((cell, i) => (i === index ? next : cell)) : r));
  return formatCsv(table.headers, rows);
}

/** Bỏ mọi dòng có cột `column` bằng `value` (bỏ khoảng trắng hai đầu): xóa cả một lớp. Trả về CSV mới. */
export function removeRowsWithValue(table: ParsedTable, column: string, value: string): string {
  const index = table.headers.indexOf(column);
  if (index < 0) return formatCsv(table.headers, table.rows);
  return formatCsv(table.headers, table.rows.filter((r) => r[index]?.trim() !== value));
}

/** Bỏ đúng một dòng (theo vị trí trong bảng). Trả về CSV mới. */
export function removeRowAt(table: ParsedTable, rowIndex: number): string {
  return formatCsv(table.headers, table.rows.filter((_, i) => i !== rowIndex));
}
