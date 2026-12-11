/**
 * Một dòng của bảng đi qua các chặng biểu diễn, với đúng các con số mô hình nhận:
 * cột số → z = (x − trung bình) ÷ độ lệch chuẩn; cột chữ → hàng 0/1 (one-hot); ghép lại thành vector.
 */
import type { PreparedData } from '@/core/tabular/prepare';
import type { VectorCell } from './vector-cell';

export type TabularSplit = 'train' | 'test';

export type TabularPiece =
  | {
      readonly kind: 'numeric';
      readonly name: string;
      /** Vị trí ô đầu tiên của cột này trong vector (bắt đầu từ 0). */
      readonly start: number;
      readonly original: number;
      readonly mean: number;
      readonly std: number;
      readonly z: number;
    }
  | {
      readonly kind: 'categorical';
      readonly name: string;
      readonly start: number;
      /** Giá trị chữ gốc; null nếu không ô nào bằng 1. */
      readonly original: string | null;
      readonly categories: readonly string[];
      readonly bits: readonly number[];
    };

export interface TabularVectorSteps {
  readonly split: TabularSplit;
  readonly rowNumber: number;
  readonly pieces: readonly TabularPiece[];
  /** Vector mô hình nhận (đã chuẩn hóa), mỗi ô ghi cột gốc đã sinh ra nó. */
  readonly cells: readonly VectorCell[];
}

/** Một dòng chọn được: tập và vị trí trong tập. */
export interface TabularRowRef {
  readonly split: TabularSplit;
  readonly index: number;
  readonly rowNumber: number;
}

/** Mọi dòng của hai tập, xếp theo số thứ tự dòng trong bảng gốc. */
export function tabularRows(data: PreparedData): TabularRowRef[] {
  const of = (split: TabularSplit) => data[split].rowNumbers.map((rowNumber, index) => ({ split, index, rowNumber }));
  return [...of('train'), ...of('test')].sort((a, b) => a.rowNumber - b.rowNumber);
}

export function tabularVectorSteps(data: PreparedData, split: TabularSplit, index: number): TabularVectorSteps | null {
  const raw = data[split].raw[index];
  const scaled = data[split].scaled[index];
  const rowNumber = data[split].rowNumbers[index];
  if (!raw || !scaled || rowNumber === undefined) return null;

  let start = 0;
  const pieces: TabularPiece[] = [];
  const cells: VectorCell[] = [];
  data.encoders.forEach((e, source) => {
    const width = e.kind === 'numeric' ? 1 : e.categories.length;
    for (let k = 0; k < width; k++) {
      cells.push({ label: data.featureNames[start + k] ?? e.name, value: scaled[start + k] as number, source });
    }
    if (e.kind === 'numeric') {
      pieces.push({ kind: 'numeric', name: e.name, start, original: raw[start] as number, mean: e.mean, std: e.std, z: scaled[start] as number });
    } else {
      const bits = raw.slice(start, start + width);
      const hot = bits.indexOf(1);
      pieces.push({ kind: 'categorical', name: e.name, start, original: hot >= 0 ? (e.categories[hot] as string) : null, categories: e.categories, bits });
    }
    start += width;
  });
  return { split, rowNumber, pieces, cells };
}
