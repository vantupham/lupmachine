import type { TextData } from '@/core/text/text-model';
import { encodeText } from '@/core/text/text-model';
import { fitVocabulary, inverseDocumentFrequency, termsOf } from '@/core/text/vectorize';
import { textVectorSteps } from './text-steps';

const TEXTS = ['mèo kêu meo', 'chó sủa', 'mèo ngủ'];
const vocab = fitVocabulary(TEXTS.map((t) => termsOf(t, 1)));
const DATA: TextData = {
  classNames: ['chó', 'mèo'],
  maxN: 1,
  train: { texts: TEXTS, y: [1, 0, 1], rowNumbers: [1, 2, 3] },
  test: { texts: [], y: [], rowNumbers: [] },
  vocab,
  idf: inverseDocumentFrequency(vocab),
  dropped: 0,
};

describe('textVectorSteps', () => {
  test('mỗi từ rơi vào ô của nó; từ lạ không có ô', () => {
    const steps = textVectorSteps(DATA, 'mèo mèo bay');

    expect(steps.vocabSize).toBe(6);
    expect(steps.tokens).toEqual([
      { term: 'mèo', slot: vocab.index.get('mèo') },
      { term: 'mèo', slot: vocab.index.get('mèo') },
      { term: 'bay', slot: null },
    ]);
  });

  test('đếm, nhân idf rồi chia cho độ dài: đúng vector mô hình nhận', () => {
    const steps = textVectorSteps(DATA, 'mèo mèo sủa');
    const expected = encodeText(DATA, 'mèo mèo sủa');

    expect(steps.counts.map((c) => c.value)).toEqual(expected.counts);
    expect(steps.values.map((c) => c.value)).toEqual(expected.tfidf);
    const meo = steps.rows.find((r) => r.term === 'mèo')!;
    expect(meo).toMatchObject({ count: 2, documents: 2 });
    expect(meo.weighted).toBeCloseTo(2 * meo.idf);
    expect(meo.value).toBeCloseTo(meo.weighted / steps.norm);
    expect(steps.rows.reduce((s, r) => s + r.value ** 2, 0)).toBeCloseTo(1);
  });

  test('từ hiếm có idf lớn hơn từ hay gặp', () => {
    const rows = textVectorSteps(DATA, 'mèo sủa').rows;
    expect(rows.find((r) => r.term === 'sủa')!.idf).toBeGreaterThan(rows.find((r) => r.term === 'mèo')!.idf);
  });

  test('câu không có từ nào đã học: độ dài 0, vector toàn 0', () => {
    const steps = textVectorSteps(DATA, 'xin chào');
    expect(steps.norm).toBe(0);
    expect(steps.rows).toEqual([]);
    expect(steps.values.every((c) => c.value === 0)).toBe(true);
  });
});
