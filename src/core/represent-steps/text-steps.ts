/**
 * Một câu đi qua các chặng biểu diễn, với đúng các con số mô hình nhận:
 * tách từ → đếm vào ô của bộ từ vựng → nhân idf → chia cho độ dài vector (chuẩn hóa).
 */
import { encodeText, type TextData } from '@/core/text/text-model';
import type { VectorCell } from './vector-cell';

export interface TextToken {
  readonly term: string;
  /** Ô của từ trong bộ từ vựng (bắt đầu từ 0); null nếu từ chưa gặp khi học. */
  readonly slot: number | null;
}

export interface TextTermRow {
  readonly slot: number;
  readonly term: string;
  readonly count: number;
  /** Số câu Huấn luyện chứa từ. */
  readonly documents: number;
  readonly idf: number;
  /** count × idf, trước khi chuẩn hóa. */
  readonly weighted: number;
  /** Giá trị cuối cùng mô hình nhận. */
  readonly value: number;
}

export interface TextVectorSteps {
  readonly tokens: readonly TextToken[];
  readonly vocabSize: number;
  readonly numDocuments: number;
  /** Các từ có mặt, theo thứ tự ô. */
  readonly rows: readonly TextTermRow[];
  /** Độ dài của vector count × idf: căn bậc hai của tổng bình phương. */
  readonly norm: number;
  readonly counts: readonly VectorCell[];
  readonly values: readonly VectorCell[];
}

export function textVectorSteps(data: TextData, sentence: string): TextVectorSteps {
  const encoded = encodeText(data, sentence);
  const { vocab, idf } = data;
  const rows: TextTermRow[] = [];
  encoded.counts.forEach((count, slot) => {
    if (count === 0) return;
    const w = idf[slot] as number;
    rows.push({ slot, term: vocab.terms[slot] as string, count, documents: vocab.documentFrequency[slot] as number, idf: w, weighted: count * w, value: encoded.tfidf[slot] as number });
  });
  const norm = Math.sqrt(rows.reduce((s, r) => s + r.weighted ** 2, 0));
  const cell = (value: number, slot: number): VectorCell => ({ value, label: vocab.terms[slot] as string, source: slot });
  return {
    tokens: encoded.terms.map((term) => ({ term, slot: vocab.index.get(term) ?? null })),
    vocabSize: vocab.terms.length,
    numDocuments: vocab.numDocuments,
    rows,
    norm,
    counts: encoded.counts.map(cell),
    values: encoded.tfidf.map(cell),
  };
}
