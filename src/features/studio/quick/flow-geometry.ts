/**
 * Hình học các đường nối 3 cột của khối "Dạy máy trong 3 bước": từ mỗi lớp ở cột 1 sang nút học ở
 * cột 2, rồi từ nút học sang cột 3. Hàm thuần (nhận khung chữ nhật đã đo), để kiểm thử không cần trình duyệt.
 */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface FlowGeometry {
  readonly width: number;
  readonly height: number;
  /** Một đường cho mỗi lớp ở cột 1, theo thứ tự lớp. */
  readonly sources: readonly string[];
  /** Đường từ nút học sang cột 3. */
  readonly handoff: string;
}

export interface FlowBoxes {
  /** Khung chứa cả 3 cột: mọi tọa độ tính tương đối với khung này. */
  readonly container: Box;
  readonly cards: readonly [Box, Box, Box];
  /** Dòng của từng lớp ở cột 1; rỗng thì chia đều mép cột 1. */
  readonly rows: readonly Box[];
  /** Nút học ở cột 2; không có thì lấy giữa phần đầu cột 2. */
  readonly hub: Box | null;
}

/** Số điểm xuất phát giả khi cột 1 không đánh dấu từng lớp (ví dụ bảng số). */
export const FALLBACK_SOURCES = 3;
/** Không có nút học thì đường nối nhắm vào chỗ này (px tính từ đỉnh cột). */
const HEADER_OFFSET = 28;

const fmt = (n: number) => Number(n.toFixed(1));
const midY = (b: Box) => (b.top + b.bottom) / 2;

/** Đường cong chữ S nằm ngang: rời điểm đầu theo phương ngang, tới điểm cuối cũng theo phương ngang. */
export function curvePath(from: Point, to: Point): string {
  const mx = fmt((from.x + to.x) / 2);
  return `M ${fmt(from.x)} ${fmt(from.y)} C ${mx} ${fmt(from.y)}, ${mx} ${fmt(to.y)}, ${fmt(to.x)} ${fmt(to.y)}`;
}

/** Tính các đường nối; null khi 3 cột không nằm cạnh nhau (màn hình hẹp xếp dọc) hoặc chưa đo được. */
export function measureFlow({ container, cards, rows, hub }: FlowBoxes): FlowGeometry | null {
  const [data, train, preview] = cards;
  const isSideBySide = data.right < train.left && train.right < preview.left;
  if (!isSideBySide) return null;
  const rel = (p: Point): Point => ({ x: p.x - container.left, y: p.y - container.top });
  const hubY = hub ? midY(hub) : train.top + HEADER_OFFSET;
  const startYs = rows.length > 0
    ? rows.map(midY)
    : Array.from({ length: FALLBACK_SOURCES }, (_, i) => data.top + ((data.bottom - data.top) * (i + 1)) / (FALLBACK_SOURCES + 1));
  const into = rel({ x: train.left, y: hubY });
  return {
    width: fmt(container.right - container.left),
    height: fmt(container.bottom - container.top),
    sources: startYs.map((y) => curvePath(rel({ x: data.right, y }), into)),
    handoff: curvePath(rel({ x: train.right, y: hubY }), rel({ x: preview.left, y: preview.top + HEADER_OFFSET })),
  };
}
