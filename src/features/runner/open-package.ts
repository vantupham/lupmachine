/**
 * Mở gói mô hình tải từ LUP Machine (.zip) hoặc riêng tệp lup-model.json, để trang "Chạy mô hình" dùng lại.
 * Dữ liệu do người dùng đưa vào nên không tin: zip đọc có giới hạn, lup-model.json kiểm tra bằng lược đồ,
 * mô hình ảnh (thư mục tfjs/) kiểm tra tên lớp và khuôn model.json trước khi nạp.
 */
import { readZip, type ZipLimits } from '@/core/project-file/zip';
import { parseModelFile, UNSAFE_TEXT, type ModelFile } from '@/core/model-export/schema';

const MB = 1024 * 1024;

const LIMITS: ZipLimits = { maxArchiveBytes: 40 * MB, maxEntries: 64, maxTotalBytes: 60 * MB };

/** Các tệp cần đọc trong gói và cỡ tối đa của từng tệp. */
const WANTED: Readonly<Record<string, number>> = {
  'lup-model.json': 20 * MB,
  'model-card.md': 256 * 1024,
  'tfjs/model.json': 2 * MB,
  'tfjs/weights.bin': 30 * MB,
  'tfjs/metadata.json': 256 * 1024,
};

const MAX_LABEL_LENGTH = 80;
/** Gói ảnh của LUP Machine có vài trăm trọng số (MobileNet + tầng phân loại), mỗi cái tối đa 4 chiều. */
const MAX_WEIGHTS = 1000;
const MAX_WEIGHT_RANK = 4;
const FLOAT32_BYTES = 4;

export interface ImageModelJson {
  readonly modelTopology: unknown;
  readonly weightsManifest: readonly { readonly paths: readonly string[]; readonly weights: readonly { readonly name: string }[] }[];
}

export type OpenedPackage =
  | { readonly kind: 'lup'; readonly file: ModelFile; readonly modelCard: string | null }
  | {
      readonly kind: 'image';
      readonly project: string;
      readonly labels: readonly string[];
      readonly modelJson: ImageModelJson;
      readonly weights: Uint8Array;
      readonly modelCard: string | null;
    };

export class PackageError extends Error {}

/** Tên tệp trong gói, bỏ một thư mục bọc ngoài nếu có ("goi/tfjs/model.json" → "tfjs/model.json"). */
function wantedName(name: string): string | null {
  if (Object.hasOwn(WANTED, name)) return name;
  const inner = name.slice(name.indexOf('/') + 1);
  return name.includes('/') && Object.hasOwn(WANTED, inner) ? inner : null;
}

const decoder = new TextDecoder();

function parseJson(bytes: Uint8Array, what: string): unknown {
  try {
    return JSON.parse(decoder.decode(bytes)) as unknown;
  } catch {
    throw new PackageError(`${what} không phải JSON hợp lệ`);
  }
}

function openLupModel(json: unknown, modelCard: string | null): OpenedPackage {
  const parsed = parseModelFile(json);
  if (!parsed.ok) throw new PackageError(`Tệp lup-model.json không đúng định dạng: ${parsed.error}`);
  return { kind: 'lup', file: parsed.model, modelCard };
}

function checkLabels(labels: unknown): readonly string[] {
  const ok =
    Array.isArray(labels) &&
    labels.length >= 2 &&
    labels.every((l) => typeof l === 'string' && l.trim().length > 0 && l.length <= MAX_LABEL_LENGTH && !UNSAFE_TEXT.test(l)) &&
    new Set(labels).size === labels.length;
  if (!ok) throw new PackageError('tfjs/metadata.json không có danh sách tên lớp hợp lệ');
  return labels as string[];
}

/** Một trọng số float32 có tên và kích thước là các số nguyên dương: trả về số byte, sai khuôn thì null. */
function weightBytes(entry: unknown): number | null {
  const { name, shape, dtype } = (entry ?? {}) as { name?: unknown; shape?: unknown; dtype?: unknown };
  if (typeof name !== 'string' || dtype !== 'float32' || !Array.isArray(shape) || shape.length > MAX_WEIGHT_RANK) return null;
  if (!shape.every((d) => Number.isSafeInteger(d) && d > 0)) return null;
  return (shape as number[]).reduce((n, d) => n * d, FLOAT32_BYTES);
}

/**
 * Khuôn model.json của gói ảnh: đúng một nhóm trọng số (tệp weights.bin), mỗi trọng số float32 có kích thước hợp lệ,
 * và TỔNG cỡ khai báo bằng đúng cỡ weights.bin — để mô hình khai báo sai không làm trình duyệt cấp phát quá nhiều bộ nhớ.
 */
function checkImageModelJson(json: unknown, weightsLength: number): ImageModelJson {
  const bad = () => new PackageError('tfjs/model.json không đúng khuôn mô hình TensorFlow.js của gói ảnh');
  if (json === null || typeof json !== 'object' || !('modelTopology' in json)) throw bad();
  const groups = (json as { weightsManifest?: unknown }).weightsManifest;
  if (!Array.isArray(groups) || groups.length !== 1) throw bad();
  const { paths, weights } = groups[0] as { paths?: unknown; weights?: unknown };
  if (!Array.isArray(paths) || paths.length !== 1 || paths[0] !== 'weights.bin') throw bad();
  if (!Array.isArray(weights) || weights.length === 0 || weights.length > MAX_WEIGHTS) throw bad();
  let total = 0;
  for (const entry of weights) {
    const bytes = weightBytes(entry);
    if (bytes === null) throw bad();
    total += bytes;
  }
  if (total !== weightsLength) throw new PackageError('tfjs/weights.bin không khớp với tfjs/model.json (gói bị hỏng hoặc thiếu)');
  return json as ImageModelJson;
}

function openImageModel(files: ReadonlyMap<string, Uint8Array>, modelCard: string | null): OpenedPackage {
  const metadata = parseJson(files.get('tfjs/metadata.json')!, 'tfjs/metadata.json') as { labels?: unknown; modelName?: unknown } | null;
  const labels = checkLabels(metadata?.labels);
  const weights = files.get('tfjs/weights.bin')!;
  const modelJson = checkImageModelJson(parseJson(files.get('tfjs/model.json')!, 'tfjs/model.json'), weights.length);
  const name = typeof metadata?.modelName === 'string' && !UNSAFE_TEXT.test(metadata.modelName) ? metadata.modelName.slice(0, MAX_LABEL_LENGTH) : '';
  return { kind: 'image', project: name || 'Mô hình ảnh', labels, modelJson, weights, modelCard };
}

/** Mở tệp người dùng chọn: gói .zip của LUP Machine, hoặc riêng tệp lup-model.json. */
export function openModelPackage(name: string, bytes: Uint8Array): OpenedPackage {
  if (/\.json$/i.test(name) || bytes[0] === 0x7b /* { */) {
    if (bytes.length > WANTED['lup-model.json']!) throw new PackageError('Tệp quá lớn');
    return openLupModel(parseJson(bytes, name), null);
  }
  let raw: Map<string, Uint8Array>;
  try {
    raw = readZip(bytes, LIMITS, (entry) => {
      const wanted = wantedName(entry);
      return wanted === null ? false : WANTED[wanted]!;
    });
  } catch (error: unknown) {
    throw new PackageError(error instanceof Error ? error.message : String(error));
  }
  const files = new Map<string, Uint8Array>();
  for (const [entry, data] of raw) {
    const wanted = wantedName(entry);
    if (wanted && !files.has(wanted)) files.set(wanted, data);
  }
  const cardBytes = files.get('model-card.md');
  const modelCard = cardBytes ? decoder.decode(cardBytes) : null;
  const lup = files.get('lup-model.json');
  if (lup) return openLupModel(parseJson(lup, 'lup-model.json'), modelCard);
  if (files.has('tfjs/model.json') && files.has('tfjs/weights.bin') && files.has('tfjs/metadata.json')) return openImageModel(files, modelCard);
  throw new PackageError('Không thấy mô hình trong tệp này: cần gói .zip tải từ nút "Tải gói mô hình" của LUP Machine (có lup-model.json hoặc thư mục tfjs/)');
}
