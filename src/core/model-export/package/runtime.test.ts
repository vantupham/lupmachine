/**
 * Kiểm thử CHÍNH bản lup-runtime.js được đặt vào gói (đóng gói bởi build/runtime-bundle.ts),
 * nạp như Node.js nạp tệp CommonJS: dự đoán phải trùng khớp hàm dự đoán của LUP.
 */
import runtimeSource from 'virtual:lup-runtime';
import { createAudioPredictor, createPosePredictor, createTabularPredictor, createTextPredictor, type Prediction } from '../predict';
import { ALL_TABULAR_KINDS, audioModel, poseModel, tabularModel, textModel } from './fixtures.test-util';

interface RuntimeModel {
  readonly kind: string;
  readonly inputs: readonly string[];
  predict(input: unknown): Prediction;
  predictFeatures?: (features: ArrayLike<number>) => Prediction;
}
interface Runtime {
  readonly version: string;
  load(source: unknown): RuntimeModel;
}

function loadRuntime(): Runtime {
  const module = { exports: {} as Record<string, unknown> };
  new Function('module', 'exports', runtimeSource)(module, module.exports);
  return module.exports as unknown as Runtime;
}

const LUP = loadRuntime();

describe('lup-runtime.js (bản đóng gói)', { timeout: 30_000 }, () => {
  test('là một tệp UMD nhỏ, không tải gì từ bên ngoài', () => {
    expect(LUP.version).toBe('1');
    expect(runtimeSource.length).toBeLessThan(200_000);
    expect(runtimeSource).not.toMatch(/\bimport\s*\(|\bfetch\(|XMLHttpRequest/);
    expect(runtimeSource).toContain('LUP');
    expect(typeof (loadRuntime() as unknown as { serialPanel: unknown }).serialPanel).toBe('function');
  });

  test.each(['naive-bayes', 'logistic'] as const)('văn bản %s: trùng khớp từ chuỗi JSON lẫn đối tượng', (kind) => {
    const { file, inputs } = textModel(kind, 'canteen');
    const fromString = LUP.load(JSON.stringify(file));
    const fromObject = LUP.load(file);
    const reference = createTextPredictor(file);
    for (const text of inputs) {
      const expected = reference.predict(text);
      expect(fromString.predict(text)).toEqual(expected);
      expect(fromObject.predict(text)).toEqual(expected);
    }
    expect(fromString.inputs).toEqual([]);
  });

  test.each(ALL_TABULAR_KINDS)('bảng số %s: trùng khớp trên mọi dòng', (kind) => {
    const { file, inputs } = tabularModel(kind);
    const model = LUP.load(JSON.stringify(file));
    const reference = createTabularPredictor(file);
    for (const row of inputs) expect(model.predict(row)).toEqual(reference.predict(row));
    expect(model.inputs).toEqual(file.columns.map((c) => c.name));
  });

  test.each(['logistic', 'knn'] as const)('âm thanh %s: trùng khớp trên mọi đoạn, cả từ 160 con số đặc trưng', (kind) => {
    const { file, signals } = audioModel(kind);
    const model = LUP.load(JSON.stringify(file));
    const reference = createAudioPredictor(file);
    for (const signal of signals) expect(model.predict(signal)).toEqual(reference.predict(signal));
    expect(model.kind).toBe('audio');
    const features = Array.from({ length: 160 }, (_, i) => -40 + (i % 7));
    expect(model.predictFeatures?.(features)).toEqual(reference.predictFeatures(features));
  });

  test.each([
    ['body', 'logistic'],
    ['hand', 'knn'],
  ] as const)('tư thế %s %s: trùng khớp trên mọi tư thế, báo rõ khi không thấy rõ khớp', (pose, kind) => {
    const { file, samples } = poseModel(pose, kind);
    const model = LUP.load(JSON.stringify(file));
    const reference = createPosePredictor(file);
    for (const keypoints of samples) expect(model.predict(keypoints)).toEqual(reference.predict(keypoints));
    expect(model.kind).toBe('pose');
    expect(() => model.predict(samples[0]!.map((k) => ({ ...k, score: 0 })))).toThrow(pose === 'body' ? 'hai vai' : 'bàn tay');
  });

  test('báo lỗi tiếng Việt khi tệp hỏng', () => {
    expect(() => LUP.load('{không phải json')).toThrow('không phải JSON hợp lệ');
    expect(() => LUP.load({ format: 'khác' })).toThrow('không phải tệp mô hình LUP Machine');
    const { file } = tabularModel('tree');
    expect(() => LUP.load({ ...file, columns: [] })).toThrow('Tệp mô hình bị hỏng');
  });
});
