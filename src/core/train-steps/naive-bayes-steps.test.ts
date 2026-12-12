import { describe, expect, it } from 'vitest';
import { fitNaiveBayes, naiveBayesScores } from '@/core/text/naive-bayes';
import { countTable, frequentWords, sentenceScore, smoothedProb } from './naive-bayes-steps';

// bộ từ: [ngon, chán, quán, tệ]
const rows = [
  [2, 0, 1, 0],
  [1, 0, 1, 0],
  [0, 1, 1, 1],
  [0, 2, 0, 1],
];
const ys = [0, 0, 1, 1];

describe('countTable', () => {
  it('counts words per class after reading the first sentences', () => {
    const after2 = countTable(rows, ys, 2, [0, 2], 2);
    expect(after2.counts).toEqual([[3, 0], [2, 0]]);
    expect(after2.totals).toEqual([5, 0]);
    const all = countTable(rows, ys, 2, [0, 2], 4);
    expect(all.counts).toEqual([[3, 0], [2, 1]]);
    expect(all.totals).toEqual([5, 6]);
  });
});

describe('frequentWords', () => {
  it('orders words by how often they appear, earlier word on ties', () => {
    expect(frequentWords(rows, 3)).toEqual([0, 1, 2]);
  });
});

describe('smoothedProb', () => {
  it('matches the probability the model learned', () => {
    const model = fitNaiveBayes(rows, ys, 2, 1);
    const { counts, totals } = countTable(rows, ys, 2, [1], 4);
    for (const c of [0, 1]) {
      const p = smoothedProb(counts[0]![c]!, totals[c]!, 1, 4);
      expect(Math.log(p.prob)).toBeCloseTo(model.featureLogProb[c]![1]!, 12);
    }
  });
});

describe('sentenceScore', () => {
  it('prior plus every word part equals the model score', () => {
    const model = fitNaiveBayes(rows, ys, 2, 1);
    const sentence = [1, 1, 0, 2];
    const score = sentenceScore(model, sentence, 2);
    const expected = naiveBayesScores(model, sentence);
    score.totals.forEach((v, c) => expect(v).toBeCloseTo(expected[c]!, 12));
    expect(score.words.map((w) => w.index)).toHaveLength(2);
    for (const c of [0, 1]) {
      const shown = score.words.reduce((s, w) => s + w.parts[c]!, 0);
      expect(score.prior[c]! + shown + score.rest[c]!).toBeCloseTo(score.totals[c]!, 12);
    }
    expect(score.winner).toBe(1);
  });
});
