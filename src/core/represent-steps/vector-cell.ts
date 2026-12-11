/** Một ô của vector: giá trị, tên (nếu ô có ý nghĩa đặt tên được) và phần gốc đã sinh ra ô. */
export interface VectorCell {
  readonly value: number;
  readonly label?: string;
  /** Chỉ số phần gốc (cột, khớp, từ…) để tô sáng khi trỏ vào ô. */
  readonly source?: number;
}

/** Giá trị tuyệt đối lớn nhất (ít nhất 1e-9) để tô màu ô theo độ lớn. */
export function maxAbsValue(cells: readonly VectorCell[]): number {
  return cells.reduce((m, c) => Math.max(m, Math.abs(c.value)), 1e-9);
}
