/**
 * Viết cây quyết định thành các câu lệnh if / else (JavaScript hoặc Python) để học sinh thấy:
 * "mô hình" chỉ là một chuỗi câu hỏi có / không về các cột dữ liệu.
 * Cột phân loại (đã mã hóa 0/1) được viết lại thành phép so sánh dễ đọc: x["Đảo"] === "Biscoe".
 */
import { UNSAFE_TEXT, type TabularModelFile } from './schema';

export type CodeLanguage = 'js' | 'python';

type TreeFile = TabularModelFile & { readonly model: { readonly type: 'tree' } };
type TreeNodeFile = Extract<TabularModelFile['model'], { type: 'tree' }>['nodes'][number];

interface Feature {
  readonly column: string;
  /** null: cột số; có giá trị: cột 0/1 "cột = giá trị". */
  readonly category: string | null;
}

function expandFeatures(columns: TabularModelFile['columns']): Feature[] {
  return columns.flatMap((c): Feature[] => (c.kind === 'numeric' ? [{ column: c.name, category: null }] : c.categories.map((category) => ({ column: c.name, category }))));
}

const quote = (s: string) => JSON.stringify(s);

/** Chữ đặt trong chú thích: mọi ký tự điều khiển / xuống dòng thành dấu cách, để chú thích không "thoát" ra thành mã. */
function commentText(s: string): string {
  return s.replace(new RegExp(UNSAFE_TEXT.source, 'gu'), ' ');
}

/** Điều kiện để đi vào nhánh TRÁI (giá trị ≤ ngưỡng). */
function condition(feature: Feature, threshold: number, lang: CodeLanguage): string {
  const ref = `x[${quote(feature.column)}]`;
  if (feature.category === null) return `${ref} <= ${String(threshold)}`;
  // Cột 0/1 chỉ có hai giá trị nên ngưỡng tách luôn nằm giữa 0 và 1 (cây của LUP chọn 0,5):
  // "≤ ngưỡng" nghĩa là "khác giá trị này".
  if (!(threshold >= 0 && threshold < 1)) throw new RangeError(`Ngưỡng ${threshold} không hợp lệ cho cột "${feature.column}"`);
  return `${ref} ${lang === 'js' ? '!==' : '!='} ${quote(feature.category)}`;
}

function leafLabel(node: TreeNodeFile, classNames: readonly string[]): string {
  let best = 0;
  node.counts.forEach((c, k) => {
    if (c > (node.counts[best] as number)) best = k;
  });
  return classNames[best] as string;
}

function leafComment(node: TreeNodeFile, classNames: readonly string[], lang: CodeLanguage): string {
  const mark = lang === 'js' ? '//' : '#';
  const counts = node.counts.map((c, k) => `${commentText(classNames[k] as string)}: ${c}`).join(', ');
  return `${mark} ${node.samples} mẫu Huấn luyện (${counts})`;
}

function writeNode(file: TreeFile, features: readonly Feature[], id: number, depth: number, lang: CodeLanguage, out: string[]): void {
  const node = file.model.nodes[id] as TreeNodeFile;
  const pad = '    '.repeat(depth);
  if (node.split === null) {
    out.push(`${pad}return ${quote(leafLabel(node, file.classNames))}${lang === 'js' ? ';' : ''}  ${leafComment(node, file.classNames, lang)}`);
    return;
  }
  const test = condition(features[node.split.feature] as Feature, node.split.threshold, lang);
  out.push(lang === 'js' ? `${pad}if (${test}) {` : `${pad}if ${test}:`);
  writeNode(file, features, node.split.left, depth + 1, lang, out);
  out.push(lang === 'js' ? `${pad}} else {` : `${pad}else:`);
  writeNode(file, features, node.split.right, depth + 1, lang, out);
  if (lang === 'js') out.push(`${pad}}`);
}

export function isTreeFile(file: TabularModelFile): file is TreeFile {
  return file.model.type === 'tree';
}

/** Hàm du_doan(x) nhận một dòng { "tên cột": giá trị } và trả về tên lớp. */
export function treeToCode(file: TreeFile, lang: CodeLanguage): string {
  const features = expandFeatures(file.columns);
  const out: string[] =
    lang === 'js'
      ? [`// Cây quyết định dự đoán "${commentText(file.target)}" — xuất từ LUP Machine`, 'function du_doan(x) {']
      : [`# Cây quyết định dự đoán "${commentText(file.target)}" — xuất từ LUP Machine`, 'def du_doan(x):'];
  writeNode(file, features, 0, 1, lang, out);
  if (lang === 'js') out.push('}');
  return `${out.join('\n')}\n`;
}
