import { parseCsv } from '@/core/tabular/csv';
import { encodeText, evaluateText, predictProbaText, prepareText, trainText, type TextData, type TrainedText } from '@/core/text/text-model';
import { examplesFrom, initialTextConfig, DEFAULT_TEXT_MODEL } from '@/features/studio/text/text-config';
import { findTextSample } from '@/features/studio/text/text-samples';
import type { WorksheetRecord } from './types';
import { LESSONS } from './index';
import { SCAM_SMS_PROBES } from './lesson-5-scam-sms';

/** Chạy đúng đường đi của studio Văn bản với cài đặt mặc định: nạp bộ câu mẫu, chia, huấn luyện. */
async function runDefault(sampleId: string): Promise<{ data: TextData; trained: TrainedText }> {
  const sample = findTextSample(sampleId)!;
  const parsed = parseCsv(await sample.load());
  if (!parsed.ok) throw new Error(parsed.error);
  const config = initialTextConfig(parsed.table)!;
  const prepared = prepareText(examplesFrom(parsed.table, config), { testRatio: config.testRatio, seed: config.seed, maxN: config.maxN });
  if (!prepared.ok) throw new Error(prepared.error.code);
  return { data: prepared.data, trained: trainText(prepared.data, config.model) };
}

const pct = (v: number) => `${(Math.round(v * 1000) / 10).toLocaleString('vi')}%`;
const textLessons = LESSONS.filter((l) => l.start.kind === 'text');

describe('Bài dùng bộ câu mẫu: số liệu mẫu khớp mô hình thật', () => {
  test('cài đặt mặc định của studio là Naive Bayes', () => {
    expect(DEFAULT_TEXT_MODEL.kind).toBe('naive-bayes');
  });

  test.each(textLessons.map((l) => [l.title, l] as const))('%s', async (_title, lesson) => {
    if (lesson.start.kind !== 'text') throw new Error();
    const { data, trained } = await runDefault(lesson.start.sample);
    const evaluation = evaluateText(trained, data);
    expect(lesson.classNames).toEqual(data.classNames);
    const records = lesson.steps.flatMap((s) => s.record ?? []);
    const confusion = records.find((r): r is Extract<WorksheetRecord, { kind: 'confusion' }> => r.kind === 'confusion');
    if (confusion) expect(confusion.answers).toEqual(evaluation.confusion);
    const score = records.find((r): r is Extract<WorksheetRecord, { kind: 'fields' }> => r.kind === 'fields' && r.fields.includes('Điểm Kiểm tra:'));
    if (score) expect(score.answers![score.fields.indexOf('Điểm Kiểm tra:')]).toBe(pct(evaluation.testAccuracy!));
    const text = JSON.stringify(lesson);
    expect(text).toContain(`${data.test.y.length} tin`);
    expect(text).toContain(`${data.train.y.length} tin`);
    expect(text).toContain(`${(100 / data.test.y.length).toLocaleString('vi')} điểm phần trăm`);
  });
});

describe('Bài tin nhắn lừa đảo: các tin được nhắc trong bài', () => {
  const predict = (trained: TrainedText, data: TextData, text: string) => {
    const proba = predictProbaText(trained, encodeText(data, text));
    const best = proba.indexOf(Math.max(...proba));
    return { label: data.classNames[best], proba: proba[best]! };
  };

  test('tin lừa mượn lời cô giáo nằm trong tập Kiểm tra và bị cho là bình thường; tin dặn uống thuốc bị báo nhầm', async () => {
    const { data, trained } = await runDefault('tin-nhan');
    const missed = data.test.texts.indexOf(SCAM_SMS_PROBES.missedScam);
    expect(data.classNames[data.test.y[missed]!]).toBe('lừa đảo');
    expect(predict(trained, data, SCAM_SMS_PROBES.missedScam).label).toBe('bình thường');
    const alarm = data.test.texts.indexOf(SCAM_SMS_PROBES.falseAlarm);
    expect(data.classNames[data.test.y[alarm]!]).toBe('bình thường');
    expect(predict(trained, data, SCAM_SMS_PROBES.falseAlarm).label).toBe('lừa đảo');
  });

  test('tin "Con ơi mẹ đây…" qua mặt được máy, độ tin cậy đúng như bài ghi', async () => {
    const { data, trained } = await runDefault('tin-nhan');
    const result = predict(trained, data, SCAM_SMS_PROBES.sneaky);
    expect(result.label).toBe('bình thường');
    expect(JSON.stringify(LESSONS)).toContain(`khoảng ${Math.round(result.proba * 100)}%`);
  });
});
