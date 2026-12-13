import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import { loadLayersModel } from '@tensorflow/tfjs-layers';
import { rgbaToModelInput, type RgbaImage } from '@/core/image/preprocess';
import { createFeatureExtractor, type FeatureExtractor } from '@/core/ml/feature-extractor';
import { FEATURE_DIM } from '@/core/ml/feature-model';
import { createRng } from '@/core/random/seeded-rng';
import { initParams, predictProba, type SoftmaxParams } from '@/core/ml/softmax-regression';
import { buildTmImageModel, denseKernel, type BaseImageModel, type TmImageInput } from './tm-image-model';

const MODEL_DIR = join(process.cwd(), 'public', 'models', 'mobilenet-v2-035');
const SIZE = 224;
const CLASSES = ['Mèo', 'Chó', 'Không có gì'];
/** float32 trong TF.js so với float64 của LUP: sai khác chỉ do làm tròn. */
const PROBA_TOLERANCE = 1e-5;

const base: BaseImageModel = {
  modelJson: JSON.parse(readFileSync(join(MODEL_DIR, 'model.json'), 'utf8')),
  weights: new Uint8Array(readFileSync(join(MODEL_DIR, 'group1-shard1of1.bin'))),
};

function head(numClasses = CLASSES.length): SoftmaxParams {
  const params = initParams(FEATURE_DIM, numClasses, createRng(11));
  // Hệ số tự do khác 0 để kiểm tra cả phần bias.
  return { ...params, bias: Float32Array.from({ length: numClasses }, (_, k) => (k - 1) * 0.3) };
}

function input(overrides: Partial<TmImageInput> = {}): TmImageInput {
  return { base, params: head(), classNames: CLASSES, project: 'Thú cưng', appVersion: '0.1.0', createdAt: '2026-12-13T08:00:00.000Z', ...overrides };
}

function image(pixel: (x: number, y: number) => [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set([...pixel(x, y), 255], (y * SIZE + x) * 4);
  return { width: SIZE, height: SIZE, data };
}

describe('buildTmImageModel', () => {
  test('metadata.json giống Teachable Machine: nhãn, cỡ ảnh, timeStamp', () => {
    const meta = JSON.parse(buildTmImageModel(input())['metadata.json']);
    expect(meta).toMatchObject({ labels: CLASSES, imageSize: 224, timeStamp: '2026-12-13T08:00:00.000Z', packageName: '@teachablemachine/image', modelName: 'Thú cưng' });
  });

  test('trọng số = MobileNet gốc + kernel [1280 × K] + bias, đúng thứ tự trong weightsManifest', () => {
    const params = head();
    const files = buildTmImageModel(input({ params }));
    const specs = JSON.parse(files['model.json']).weightsManifest[0].weights as { name: string; shape: number[] }[];
    expect(specs.slice(-2)).toEqual([
      { name: 'dense_1/kernel', shape: [FEATURE_DIM, 3], dtype: 'float32' },
      { name: 'dense_1/bias', shape: [3], dtype: 'float32' },
    ]);
    const bin = files['weights.bin'];
    expect(bin.byteLength).toBe(base.weights.byteLength + (FEATURE_DIM * 3 + 3) * 4);
    expect(bin.subarray(0, base.weights.byteLength)).toEqual(base.weights);
    const tail = new Float32Array(bin.slice(base.weights.byteLength).buffer);
    expect(Array.from(tail.subarray(0, FEATURE_DIM * 3))).toEqual(Array.from(denseKernel(params)));
    expect(Array.from(tail.subarray(FEATURE_DIM * 3))).toEqual(Array.from(params.bias));
  });

  test('denseKernel chuyển vị: kernel[j][k] = W[k][j]', () => {
    const params: SoftmaxParams = { dim: 2, numClasses: 3, weights: Float32Array.from([1, 2, 3, 4, 5, 6]), bias: new Float32Array(3) };
    expect(Array.from(denseKernel(params))).toEqual([1, 3, 5, 2, 4, 6]);
  });

  test.each([
    ['thiếu lớp', input({ classNames: ['Mèo'], params: head(1) }), 'ít nhất 2 lớp'],
    ['số lớp không khớp tầng phân loại', input({ classNames: ['Mèo', 'Chó'] }), 'không khớp'],
    ['trọng số NaN', input({ params: { ...head(), weights: Float32Array.from(head().weights, (v, i) => (i === 5 ? Number.NaN : v)) } }), 'NaN'],
    ['tên lớp trùng', input({ classNames: ['Mèo', 'Mèo', 'Chó'] }), 'trùng tên'],
    ['tên lớp có ký tự điều khiển', input({ classNames: ['Mèo', 'Chó\n', 'Gà'] }), 'không hợp lệ'],
    ['mô hình nền sai định dạng', input({ base: { modelJson: { format: 'graph-model' }, weights: new Uint8Array(4) } }), 'không đúng định dạng'],
    ['trọng số nền bị cắt', input({ base: { ...base, weights: base.weights.subarray(8) } }), 'thiếu hoặc thừa'],
  ])('báo lỗi rõ ràng: %s', (_name, bad, message) => {
    expect(() => buildTmImageModel(bad)).toThrow(message);
  });
});

describe('mô hình xuất ra chạy bằng TensorFlow.js cho kết quả giống LUP Machine', () => {
  let extractor: FeatureExtractor;

  beforeAll(async () => {
    await tf.setBackend('cpu');
    const manifest = base.modelJson as { modelTopology: object; weightsManifest: { weights: tf.io.WeightsManifestEntry[] }[] };
    extractor = await createFeatureExtractor(
      tf.io.fromMemory({ modelTopology: manifest.modelTopology, weightSpecs: manifest.weightsManifest[0]!.weights, weightData: base.weights.slice().buffer }),
    );
  }, 60_000);

  afterAll(() => extractor?.dispose());

  test('xác suất TF.js = softmax(W·đặc trưng + b) của LUP', async () => {
    const params = head();
    const files = buildTmImageModel(input({ params }));
    const json = JSON.parse(files['model.json']);
    const model = await loadLayersModel(
      tf.io.fromMemory({ modelTopology: json.modelTopology, weightSpecs: json.weightsManifest[0].weights, weightData: files['weights.bin'].slice().buffer }),
    );
    const images = [image((x, y) => [x, y, (x * y) % 256]), image((x) => (Math.floor(x / 16) % 2 === 0 ? [250, 200, 10] : [0, 40, 90]))];
    const features = await extractor.extract(images);
    const batch = tf.tensor4d(Float32Array.from(images.flatMap((img) => Array.from(rgbaToModelInput(img)))), [images.length, SIZE, SIZE, 3]);
    const output = model.predict(batch) as tf.Tensor;
    const got = (await output.data()) as Float32Array;
    tf.dispose([batch, output]);
    model.dispose();

    features.forEach((f, n) => {
      const expected = predictProba(params, f);
      expected.forEach((p, k) => expect(Math.abs((got[n * CLASSES.length + k] as number) - p)).toBeLessThan(PROBA_TOLERANCE));
    });
  }, 120_000);
});
