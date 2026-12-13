/** Ô vuông trong ảnh gốc mà mô hình nhìn vào — tách khỏi detectors.ts để dùng được mà không nạp TF.js. */

/** Vùng vuông trong ảnh gốc mà mô hình bàn tay nhìn vào (bàn tay cần nằm trong khung này). */
export interface SquareBox {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** Ô vuông nhỏ nhất bao trọn ảnh, ảnh nằm giữa (phần thừa là viền đen). */
export function letterboxBox(width: number, height: number): SquareBox {
  const size = Math.max(width, height);
  return { x: (width - size) / 2, y: (height - size) / 2, size };
}

/** Khung hướng dẫn đặt bàn tay khi dùng camera: ô vuông ở giữa, cạnh bằng 70% cạnh ngắn của khung hình. */
export function handGuideBox(width: number, height: number): SquareBox {
  const size = Math.round(Math.min(width, height) * 0.7);
  return { x: Math.round((width - size) / 2), y: Math.round((height - size) / 2), size };
}
