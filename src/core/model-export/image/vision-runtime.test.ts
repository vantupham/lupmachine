/**
 * Kiểm thử CHÍNH bản lup-vision.js đặt vào gói ảnh (đóng gói bởi build/runtime-bundle.ts, kèm TensorFlow.js):
 * nạp mô hình từ dữ liệu kiểu model-data.js, dự đoán phải trùng LUP Machine (đặc trưng MobileNet + softmax).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import visionSource from 'virtual:lup-vision';
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import type { RgbaImage } from '@/core/image/preprocess';
import { createFeatureExtractor } from '@/core/ml/feature-extractor';
import { FEATURE_DIM } from '@/core/ml/feature-model';
import { initParams, predictProba } from '@/core/ml/softmax-regression';
import { createRng } from '@/core/random/seeded-rng';
import { bytesToBase64 } from './model-data';
import { buildTmImageModel, type BaseImageModel } from './tm-image-model';

interface VisionPrediction {
  readonly label: string;
  readonly index: number;
  readonly probabilities: readonly { label: string; probability: number }[];
}
interface Vision {
  readonly version: string;
  loadImageModel(data: unknown): Promise<{ labels: string[]; predictPixels(image: RgbaImage): VisionPrediction & { slug: string }; dispose(): void }>;
}

const MODEL_DIR = join(process.cwd(), 'public', 'models', 'mobilenet-v2-035');
const SIZE = 224;
const LABELS = ['Đỏ', 'Xanh', 'Sọc'];
const PROBA_TOLERANCE = 1e-5;

const base: BaseImageModel = {
  modelJson: JSON.parse(readFileSync(join(MODEL_DIR, 'model.json'), 'utf8')),
  weights: new Uint8Array(readFileSync(join(MODEL_DIR, 'group1-shard1of1.bin'))),
};
const params = { ...initParams(FEATURE_DIM, LABELS.length, createRng(5)), bias: Float32Array.from([0.2, -0.1, 0]) };
const tm = buildTmImageModel({ base, params, classNames: LABELS, project: 'Màu', appVersion: '0.1.0', createdAt: '2026-12-13T08:00:00.000Z' });

function image(pixel: (x: number, y: number) => [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set([...pixel(x, y), 255], (y * SIZE + x) * 4);
  return { width: SIZE, height: SIZE, data };
}

function loadVision(): Vision {
  const module = { exports: {} as Record<string, unknown> };
  new Function('module', 'exports', visionSource)(module, module.exports);
  return module.exports as unknown as Vision;
}

describe('lup-vision.js (bản đóng gói, kèm TensorFlow.js)', () => {
  test('một tệp UMD, cỡ vừa phải', () => {
    expect(visionSource.length).toBeLessThan(2_500_000);
    expect(loadVision().version).toBe('1');
  });

  test('dự đoán trùng LUP Machine', async () => {
    await tf.setBackend('cpu');
    const extractor = await createFeatureExtractor(
      tf.io.fromMemory({ modelTopology: (base.modelJson as { modelTopology: object }).modelTopology, weightSpecs: (base.modelJson as { weightsManifest: { weights: tf.io.WeightsManifestEntry[] }[] }).weightsManifest[0]!.weights, weightData: base.weights.slice().buffer }),
    );
    const images = [image((x, y) => [200, (x + y) % 256, 30]), image((x) => (Math.floor(x / 20) % 2 === 0 ? [255, 255, 255] : [0, 0, 120]))];
    const features = await extractor.extract(images);
    extractor.dispose();

    const model = await loadVision().loadImageModel({ labels: LABELS, modelJson: JSON.parse(tm['model.json']), weights: bytesToBase64(tm['weights.bin']) });
    expect(model.labels).toEqual(LABELS);
    images.forEach((img, n) => {
      const got = model.predictPixels(img);
      const expected = predictProba(params, features[n]!);
      got.probabilities.forEach((p, k) => {
        expect(p.label).toBe(LABELS[k]);
        expect(Math.abs(p.probability - expected[k]!)).toBeLessThan(PROBA_TOLERANCE);
      });
      expect(got.label).toBe(LABELS[got.index]);
      expect(got.slug).toBe(['do', 'xanh', 'soc'][got.index]);
    });
    model.dispose();
  }, 120_000);

  test('dữ liệu sai định dạng hoặc số lớp không khớp thì báo lỗi rõ', async () => {
    const vision = loadVision();
    await expect(vision.loadImageModel({ labels: ['a'] })).rejects.toThrow('không đúng định dạng');
    await expect(
      vision.loadImageModel({ labels: ['a', 'b'], modelJson: JSON.parse(tm['model.json']), weights: bytesToBase64(tm['weights.bin']) }),
    ).rejects.toThrow('3 đầu ra nhưng có 2 tên lớp');
  }, 60_000);
});
