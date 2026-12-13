/**
 * detector-data.js của gói tư thế: mô hình nhận dạng khớp (MoveNet hoặc Hand Landmark, Apache-2.0) gói vào một tệp
 * JavaScript để trang index.html mở bằng file:// vẫn nạp được (không fetch). Trọng số các tệp .bin nối theo đúng
 * thứ tự trong model.json rồi mã hóa base64.
 */
import type { PoseKind } from '@/core/pose/features';
import { POSE_DETECTORS } from '../schema';
import { bytesToBase64 } from '../image/model-data';

/** model.json của mô hình nhận dạng khớp (dạng graph-model của TF.js). */
export interface DetectorModelJson {
  readonly format?: string;
  readonly modelTopology: unknown;
  readonly signature?: unknown;
  readonly weightsManifest: readonly { readonly paths: readonly string[]; readonly weights: readonly unknown[] }[];
}

export interface DetectorFiles {
  readonly modelJson: DetectorModelJson;
  /** Nội dung các tệp trong weightsManifest[0].paths, cùng thứ tự. */
  readonly shards: readonly Uint8Array[];
}

/** Tên tệp trọng số cần tải, theo thứ tự (kiểm tra model.json đúng một nhóm). */
export function detectorShardPaths(modelJson: DetectorModelJson): readonly string[] {
  const groups = modelJson.weightsManifest;
  if (!Array.isArray(groups) || groups.length !== 1 || !Array.isArray(groups[0]?.paths) || groups[0].paths.length === 0) {
    throw new Error('model.json của mô hình nhận dạng khớp không đúng định dạng');
  }
  return groups[0].paths;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function detectorDataJs(pose: PoseKind, files: DetectorFiles): string {
  const paths = detectorShardPaths(files.modelJson);
  if (paths.length !== files.shards.length) throw new Error(`Cần ${paths.length} tệp trọng số, nhận ${files.shards.length}`);
  const group = files.modelJson.weightsManifest[0]!;
  const modelJson = { format: files.modelJson.format, modelTopology: files.modelJson.modelTopology, signature: files.modelJson.signature, weightsManifest: [{ weights: group.weights }] };
  const data = { kind: pose, detector: POSE_DETECTORS[pose], modelJson, weights: bytesToBase64(concat(files.shards)) };
  return `// Mô hình nhận dạng ${pose === 'body' ? 'khớp cơ thể (MoveNet SinglePose Lightning)' : 'điểm mốc bàn tay (MediaPipe Hand Landmark lite)'} — giấy phép Apache-2.0, xem NOTICE.txt\nvar LUP_POSE_DETECTOR = ${JSON.stringify(data)};\n`;
}
