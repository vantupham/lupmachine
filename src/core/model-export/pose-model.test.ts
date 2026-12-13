import { encodeVector, predictVector } from '@/core/ml/vector-classifier';
import { poseFeatures } from '@/core/pose/features';
import { poseModel } from './package/fixtures.test-util';
import { containsTrainingData } from './export-model';
import { createPosePredictor } from './predict';
import { parseModelFile } from './schema';

const CASES = [
  ['body', 'logistic'],
  ['body', 'knn'],
  ['hand', 'logistic'],
  ['hand', 'knn'],
] as const;

describe('mô hình tư thế trong lup-model.json', { timeout: 30_000 }, () => {
  test.each(CASES)('%s %s: dự đoán trùng Studio trên mọi tư thế', (pose, kind) => {
    const { file, data, trained, samples } = poseModel(pose, kind);
    const predictor = createPosePredictor(file);
    for (const keypoints of samples) {
      const expected = predictVector(trained, encodeVector(data, poseFeatures(pose, keypoints)!));
      const got = predictor.predict(keypoints);
      expect(got.index).toBe(expected.label);
      got.probabilities.forEach((p, k) => expect(p).toBeCloseTo(expected.proba[k]!, 12));
    }
  });

  test('ghi loại tư thế, đúng mô hình nhận dạng khớp và kích thước; k-NN bị đánh dấu là có dữ liệu Huấn luyện', () => {
    const body = poseModel('body', 'logistic').file;
    expect(body).toMatchObject({ kind: 'pose', pose: 'body', detector: 'movenet-lightning-4' });
    expect(body.mean).toHaveLength(34);
    expect(containsTrainingData(body)).toBe(false);
    const hand = poseModel('hand', 'knn').file;
    expect(hand).toMatchObject({ pose: 'hand', detector: 'hand-landmark-lite-1' });
    expect(hand.mean).toHaveLength(42);
    expect(containsTrainingData(hand)).toBe(true);
  });

  test('tệp lạ bị từ chối: sai mô hình nhận dạng khớp, sai số chiều', () => {
    const { file } = poseModel('body', 'logistic');
    expect(parseModelFile({ ...file, detector: 'hand-landmark-lite-1' })).toMatchObject({ ok: false, error: expect.stringContaining('movenet-lightning-4') });
    expect(parseModelFile({ ...file, pose: 'hand' }).ok).toBe(false);
    expect(parseModelFile(JSON.parse(JSON.stringify(file)))).toMatchObject({ ok: true });
  });

  test('đầu vào sai hoặc không thấy rõ khớp được báo rõ', () => {
    const { file, samples } = poseModel('body', 'logistic');
    const predictor = createPosePredictor(file);
    expect(() => predictor.predict(samples[0]!.slice(1))).toThrow('đúng 17 khớp');
    expect(() => predictor.predict(samples[0]!.map((p, i) => (i === 3 ? { ...p, x: Number.NaN } : p)))).toThrow('ba con số');
    const hidden = samples[0]!.map((p, i) => (i === 11 ? { ...p, score: 0.01 } : p));
    expect(() => predictor.predict(hidden)).toThrow('hai vai và hai hông');
  });
});
