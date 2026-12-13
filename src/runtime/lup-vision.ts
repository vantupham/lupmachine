/**
 * lup-vision.js: chạy mô hình ẢNH xuất từ LUP Machine ngay trong trình duyệt, kể cả khi mở bằng file://
 * (không fetch: mô hình và trọng số base64 nằm trong model-data.js, nạp bằng thẻ <script>).
 * Gồm TensorFlow.js (lõi, layers, máy tính CPU và WebGL) và đúng cách tiền xử lý của LUP Machine:
 * cắt phần vuông giữa → 224×224 → giá trị điểm ảnh v / 127,5 − 1.
 *
 *   const model = await LUPVision.loadImageModel(LUP_IMAGE_MODEL);
 *   const ketQua = model.predict(videoHoacAnh); // { label, index, probabilities: [{ label, probability }] }
 */
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import { loadLayersModel, type LayersModel } from '@tensorflow/tfjs-layers';
import { centerCropBox, MODEL_INPUT_SIZE, rgbaToModelInput, type RgbaImage } from '@/core/image/preprocess';

export const version = '1';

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
  readonly index: number;
  readonly probabilities: readonly ClassScore[];
}

export interface ImageModel {
  readonly labels: readonly string[];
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
  let canvas: HTMLCanvasElement | null = null;

  const predictPixels = (image: RgbaImage): ImagePrediction => {
    if (image.width !== MODEL_INPUT_SIZE || image.height !== MODEL_INPUT_SIZE) throw new RangeError(`Ảnh phải có kích thước ${MODEL_INPUT_SIZE}×${MODEL_INPUT_SIZE}`);
    const probs = tf.tidy(() => {
      const x = tf.tensor4d(rgbaToModelInput(image), [1, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE, 3]);
      return (model.predict(x) as tf.Tensor).dataSync();
    });
    const probabilities = labels.map((label, i) => ({ label, probability: probs[i] as number }));
    const index = probabilities.reduce((best, p, i) => (p.probability > (probabilities[best] as ClassScore).probability ? i : best), 0);
    return { label: labels[index] as string, index, probabilities };
  };

  return {
    labels,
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
