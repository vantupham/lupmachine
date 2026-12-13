/**
 * model-data.js của gói ảnh: cùng mô hình với thư mục tfjs/, nhưng viết thành MỘT tệp JavaScript
 * (trọng số mã hóa base64) để index.html mở bằng file:// nạp được qua thẻ <script> (fetch bị chặn).
 */
import type { TmImageFiles } from './tm-image-model';

/** Chia nhỏ để String.fromCharCode không vượt giới hạn số đối số. */
const CHUNK = 0x8000;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

export function imageModelDataJs(tm: TmImageFiles, project: string): string {
  const labels: unknown = (JSON.parse(tm['metadata.json']) as { labels?: unknown }).labels;
  const data = { project, labels, modelJson: JSON.parse(tm['model.json']) as unknown, weights: bytesToBase64(tm['weights.bin']) };
  return `// Mô hình ảnh — cùng nội dung với thư mục tfjs/ (trọng số mã hóa base64)\nvar LUP_IMAGE_MODEL = ${JSON.stringify(data)};\n`;
}
