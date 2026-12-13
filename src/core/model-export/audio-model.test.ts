import { encodeVector, predictVector } from '@/core/ml/vector-classifier';
import { audioFeatures, fitClip } from '@/core/audio/features';
import { audioModel } from './package/fixtures.test-util';
import { containsTrainingData } from './export-model';
import { createAudioPredictor } from './predict';
import { parseModelFile } from './schema';

const KINDS = ['logistic', 'knn'] as const;

describe('mô hình âm thanh trong lup-model.json', { timeout: 30_000 }, () => {
  test.each(KINDS)('%s: dự đoán trùng Studio trên mọi đoạn âm thanh (cả đoạn dài, có im lặng phía trước)', (kind) => {
    const { file, data, trained, signals } = audioModel(kind);
    const predictor = createAudioPredictor(file);
    const padded = Float32Array.from([...new Array<number>(4000).fill(0), ...signals[0]!, ...new Array<number>(9000).fill(0)]);
    for (const signal of [...signals, padded]) {
      const expected = predictVector(trained, encodeVector(data, audioFeatures(fitClip(signal))));
      const got = predictor.predict(signal);
      expect(got.index).toBe(expected.label);
      got.probabilities.forEach((p, k) => expect(p).toBeCloseTo(expected.proba[k]!, 12));
    }
  });

  test('ghi đúng cách tính đặc trưng, chuẩn hóa và nhãn; k-NN bị đánh dấu là có dữ liệu Huấn luyện', () => {
    const logistic = audioModel('logistic').file;
    expect(logistic).toMatchObject({ kind: 'audio', task: 'classification', classNames: ['Chuông', 'Còi', 'Trống'], classSlugs: ['chuong', 'coi', 'trong'] });
    expect(logistic.audio).toEqual({ sampleRate: 16000, clipSamples: 16000, nFft: 512, winLength: 400, hopLength: 160, nMels: 40, timeSegments: 4 });
    expect(logistic.mean).toHaveLength(160);
    expect(containsTrainingData(logistic)).toBe(false);
    const knn = audioModel('knn').file;
    expect(containsTrainingData(knn)).toBe(true);
    expect(knn.model.type === 'knn' && knn.model.points[0]).toHaveLength(160);
  });

  test('tệp lạ bị từ chối: cách tính đặc trưng khác, thiếu số, độ lệch chuẩn bằng 0', () => {
    const { file } = audioModel('logistic');
    expect(parseModelFile({ ...file, audio: { ...file.audio, nMels: 64 } }).ok).toBe(false);
    expect(parseModelFile({ ...file, mean: file.mean.slice(1) })).toMatchObject({ ok: false, error: expect.stringContaining('160') });
    expect(parseModelFile({ ...file, std: file.std.map((v, i) => (i === 3 ? 0 : v)) }).ok).toBe(false);
    expect(parseModelFile(JSON.parse(JSON.stringify(file)))).toMatchObject({ ok: true });
  });

  test('đầu vào sai được báo rõ', () => {
    const predictor = createAudioPredictor(audioModel('logistic').file);
    expect(() => predictor.predict([])).toThrow('Cần một đoạn âm thanh');
    expect(() => predictor.predict('abc' as unknown as number[])).toThrow('Cần một đoạn âm thanh');
    expect(() => predictor.predict([0.1, Number.NaN])).toThrow('không phải số');
    expect(() => predictor.predictFeatures([1, 2, 3])).toThrow('đúng 160 con số');
  });
});
