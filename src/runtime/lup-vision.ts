/**
 * lup-vision.js: chạy mô hình ẢNH xuất từ LUP Machine ngay trong trình duyệt, kể cả khi mở bằng file://
 * (không fetch: mô hình và trọng số base64 nằm trong model-data.js, nạp bằng thẻ <script>).
 * Gồm TensorFlow.js (lõi, layers, máy tính CPU và WebGL) và đúng cách tiền xử lý của LUP Machine:
 * cắt phần vuông giữa → 224×224 → giá trị điểm ảnh v / 127,5 − 1.
 *
 *   const model = await LUPVision.loadImageModel(LUP_IMAGE_MODEL);
 *   const ketQua = model.predict(videoHoacAnh); // { label, index, probabilities: [{ label, probability }] }
 *
 * Gói TƯ THẾ dùng thêm mô hình nhận dạng khớp (MoveNet hoặc Hand Landmark) nằm trong detector-data.js:
 *
 *   const detector = await LUPVision.loadPoseDetector(LUP_POSE_DETECTOR);
 *   const { keypoints } = await detector.detect(video, { mirror: true, guide: true });
 *   const ketQua = LUP.load(LUP_MODEL).predict(keypoints);
 */
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import { loadLayersModel, type LayersModel } from '@tensorflow/tfjs-layers';
import { loadGraphModel } from '@tensorflow/tfjs-converter';
import { handGuideBox, letterboxBox, type SquareBox } from '@/core/pose/boxes';
import { createBodyDetector, createHandDetector } from '@/core/pose/detectors';
import { BODY_EDGES, HAND_EDGES, type Keypoint } from '@/core/pose/keypoints';
import { classSlugs } from '@/core/model-export/class-slug';
import { centerCropBox, MODEL_INPUT_SIZE, rgbaToModelInput, type RgbaImage } from '@/core/image/preprocess';

export const version = '1';

/** Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua Web Serial (xem README của gói). */
export { connectSerial, createSerialSender, SERIAL_BAUD_RATE, serialMessage, serialPanel, serialSupported, type SerialLink, type SerialPanel, type SerialSender, type SerialStatus } from './serial';

/** Các cặp khớp nối với nhau để vẽ bộ xương (chỉ số theo thứ tự khớp). */
export const POSE_EDGES = { body: BODY_EDGES, hand: HAND_EDGES } as const;

/** Nội dung model-data.js trong gói ảnh. */
export interface ImageModelData {
  readonly labels: readonly string[];
  readonly modelJson: { readonly modelTopology: unknown; readonly weightsManifest: readonly { readonly weights: readonly tf.io.WeightsManifestEntry[] }[] };
  /** tfjs/weights.bin mã hóa base64. */
  readonly weights: string;
}

export interface ClassScore {
  readonly label: string;
  readonly probability: number;
}

export interface ImagePrediction {
  readonly label: string;
  /** Tên lớp không dấu (gửi qua Serial tới mạch), giống README của gói. */
  readonly slug: string;
  readonly index: number;
  readonly probabilities: readonly ClassScore[];
}

export interface ImageModel {
  readonly labels: readonly string[];
  /** Tên lớp không dấu, cùng thứ tự với labels. */
  readonly slugs: readonly string[];
  /** Ảnh, khung hình camera hay canvas bất kỳ kích thước: tự cắt phần vuông giữa. mirror = lật ngang như gương. */
  predict(source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap, options?: { readonly mirror?: boolean }): ImagePrediction;
  /** Ảnh đã là 224×224 RGBA (giống dữ liệu LUP Machine lưu). */
  predictPixels(image: RgbaImage): ImagePrediction;
  dispose(): void;
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function sourceSize(source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap): { width: number; height: number } {
  if ('videoWidth' in source) return { width: source.videoWidth, height: source.videoHeight };
  if ('naturalWidth' in source) return { width: source.naturalWidth, height: source.naturalHeight };
  return { width: source.width, height: source.height };
}

function checkData(data: ImageModelData): void {
  const ok =
    data !== null &&
    typeof data === 'object' &&
    Array.isArray(data.labels) &&
    data.labels.length >= 2 &&
    data.labels.every((l) => typeof l === 'string') &&
    typeof data.weights === 'string' &&
    Array.isArray(data.modelJson?.weightsManifest) &&
    data.modelJson.weightsManifest.length === 1;
  if (!ok) throw new Error('Tệp mô hình ảnh không đúng định dạng (cần model-data.js xuất từ LUP Machine)');
}

export async function loadImageModel(data: ImageModelData): Promise<ImageModel> {
  checkData(data);
  // TF.js tự chọn WebGL (nhanh), máy không có WebGL thì dùng CPU (chậm hơn nhưng vẫn đúng).
  await tf.ready();
  const weights = base64ToBytes(data.weights);
  const model: LayersModel = await loadLayersModel(
    tf.io.fromMemory({
      modelTopology: data.modelJson.modelTopology as tf.io.ModelJSON['modelTopology'],
      weightSpecs: [...data.modelJson.weightsManifest[0]!.weights],
      weightData: weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength) as ArrayBuffer,
    }),
  );
  const outputs = model.outputs[0]?.shape.at(-1);
  if (outputs !== data.labels.length) {
    model.dispose();
    throw new Error(`Mô hình có ${String(outputs)} đầu ra nhưng có ${data.labels.length} tên lớp`);
  }
  const labels = [...data.labels];
  const slugs = classSlugs(labels);
  let canvas: HTMLCanvasElement | null = null;

  const predictPixels = (image: RgbaImage): ImagePrediction => {
    if (image.width !== MODEL_INPUT_SIZE || image.height !== MODEL_INPUT_SIZE) throw new RangeError(`Ảnh phải có kích thước ${MODEL_INPUT_SIZE}×${MODEL_INPUT_SIZE}`);
    const probs = tf.tidy(() => {
      const x = tf.tensor4d(rgbaToModelInput(image), [1, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE, 3]);
      return (model.predict(x) as tf.Tensor).dataSync();
    });
    const probabilities = labels.map((label, i) => ({ label, probability: probs[i] as number }));
    const index = probabilities.reduce((best, p, i) => (p.probability > (probabilities[best] as ClassScore).probability ? i : best), 0);
    return { label: labels[index] as string, slug: slugs[index] as string, index, probabilities };
  };

  return {
    labels,
    slugs,
    predictPixels,
    predict(source, options = {}) {
      const { width, height } = sourceSize(source);
      if (!(width > 0 && height > 0)) throw new Error('Ảnh hoặc camera chưa sẵn sàng');
      canvas ??= Object.assign(document.createElement('canvas'), { width: MODEL_INPUT_SIZE, height: MODEL_INPUT_SIZE });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Trình duyệt không vẽ được ảnh (canvas 2D)');
      const { sx, sy, size } = centerCropBox(width, height);
      ctx.save();
      if (options.mirror) {
        ctx.translate(MODEL_INPUT_SIZE, 0);
        ctx.scale(-1, 1);
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, sx, sy, size, size, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
      ctx.restore();
      return predictPixels(ctx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE));
    },
    dispose: () => model.dispose(),
  };
}

/** Nội dung detector-data.js trong gói tư thế: model.json của mô hình nhận dạng khớp và các tệp trọng số nối lại, base64. */
export interface PoseDetectorData {
  readonly kind: 'body' | 'hand';
  readonly modelJson: {
    readonly modelTopology: unknown;
    readonly format?: string;
    readonly signature?: unknown;
    readonly weightsManifest: readonly { readonly weights: readonly tf.io.WeightsManifestEntry[] }[];
  };
  readonly weights: string;
}

export interface PoseDetection {
  /** Tọa độ theo pixel của khung hình (đã lật nếu mirror), độ tin cậy 0–1. */
  readonly keypoints: Keypoint[];
  /** Bàn tay: xác suất có bàn tay trong khung; cơ thể: độ tin cậy trung bình. */
  readonly score: number;
  readonly width: number;
  readonly height: number;
  /** Bàn tay: ô vuông mô hình đã nhìn vào. */
  readonly box: SquareBox | null;
}

export interface PoseDetector {
  readonly kind: 'body' | 'hand';
  /**
   * mirror: lật ngang như gương (camera trước, giống LUP Machine).
   * guide (chỉ bàn tay): chỉ nhìn ô vuông giữa khung, cạnh 70% cạnh ngắn — như khung hướng dẫn của camera trong LUP Machine;
   * không có guide: nhìn cả ảnh (như khi tải ảnh lên).
   */
  detect(source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap, options?: { readonly mirror?: boolean; readonly guide?: boolean }): Promise<PoseDetection>;
  /** Ảnh đã đọc thành điểm ảnh RGBA (không thu nhỏ, không lật). */
  detectPixels(image: RgbaImage, options?: { readonly guide?: boolean }): Promise<PoseDetection>;
  dispose(): void;
}

/** Ảnh tải lên lớn được thu nhỏ cạnh dài về chừng này (giống LUP Machine), để máy yếu không bị chậm. */
const MAX_SIDE = 1280;

function checkDetectorData(data: PoseDetectorData): void {
  const ok =
    data !== null &&
    typeof data === 'object' &&
    (data.kind === 'body' || data.kind === 'hand') &&
    typeof data.weights === 'string' &&
    Array.isArray(data.modelJson?.weightsManifest) &&
    data.modelJson.weightsManifest.length === 1;
  if (!ok) throw new Error('Tệp mô hình nhận dạng khớp không đúng định dạng (cần detector-data.js xuất từ LUP Machine)');
}

export async function loadPoseDetector(data: PoseDetectorData): Promise<PoseDetector> {
  checkDetectorData(data);
  await tf.ready();
  const weights = base64ToBytes(data.weights);
  const model = await loadGraphModel(
    tf.io.fromMemory({
      modelTopology: data.modelJson.modelTopology as tf.io.ModelJSON['modelTopology'],
      format: data.modelJson.format,
      signature: data.modelJson.signature as tf.io.ModelJSON['signature'],
      weightSpecs: [...data.modelJson.weightsManifest[0]!.weights],
      weightData: weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength) as ArrayBuffer,
    }),
  );
  const detectBody = data.kind === 'body' ? createBodyDetector(model) : null;
  const detectHand = createHandDetector(model);
  let canvas: HTMLCanvasElement | null = null;

  const grab = (source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap, mirror: boolean): RgbaImage => {
    const size = sourceSize(source);
    if (!(size.width > 0 && size.height > 0)) throw new Error('Ảnh hoặc camera chưa sẵn sàng');
    // Như LUP Machine: chỉ ẢNH tải lên được thu nhỏ; khung hình camera giữ nguyên kích thước.
    const isPhoto = typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement;
    const scale = isPhoto ? Math.min(1, MAX_SIDE / Math.max(size.width, size.height)) : 1;
    const width = Math.round(size.width * scale);
    const height = Math.round(size.height * scale);
    canvas ??= document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Trình duyệt không vẽ được ảnh (canvas 2D)');
    ctx.save();
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, width, height);
    ctx.restore();
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  };

  const detectPixels = async (image: RgbaImage, options: { readonly guide?: boolean } = {}): Promise<PoseDetection> => {
    if (detectBody) {
      const keypoints = await detectBody(image);
      return { keypoints, score: keypoints.reduce((s, k) => s + k.score, 0) / keypoints.length, width: image.width, height: image.height, box: null };
    }
    const box = options.guide ? handGuideBox(image.width, image.height) : letterboxBox(image.width, image.height);
    const r = await detectHand(image, box);
    return { keypoints: r.keypoints, score: r.handScore, width: image.width, height: image.height, box };
  };

  return {
    kind: data.kind,
    detectPixels,
    // async: lỗi đọc khung hình (ảnh hỏng, camera chưa sẵn sàng) thành Promise bị từ chối, không ném ra ngoài.
    detect: async (source, options = {}) => detectPixels(grab(source, options.mirror === true), options),
    dispose: () => model.dispose(),
  };
}
