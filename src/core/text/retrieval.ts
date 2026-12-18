/**
 * Chatbot truy xuất (ý tưởng của "tìm rồi mới trả lời"): không sinh chữ mới, chỉ tìm câu hỏi gần nhất
 * trong bộ hỏi–đáp bằng TF-IDF và độ tương đồng cosin, rồi trả về câu trả lời đã soạn sẵn.
 * Không tìm thấy câu nào đủ gần thì nói "chưa biết" thay vì đoán bừa.
 */
import { countVector, fitVocabulary, inverseDocumentFrequency, ngrams, tokenize, tfidfVector, type Vocabulary } from './vectorize';

export interface QaPair {
  readonly question: string;
  readonly answer: string;
}

export interface RetrievalIndex {
  readonly pairs: readonly QaPair[];
  /** Từ bị bỏ qua khi so câu (từ để hỏi, hư từ); rỗng thì giữ mọi từ. */
  readonly stopWords: ReadonlySet<string>;
  readonly vocab: Vocabulary;
  readonly idf: readonly number[];
  /** Vector TF-IDF (đã chuẩn hóa) của từng câu hỏi trong bộ. */
  readonly vectors: readonly (readonly number[])[];
}

export interface Match {
  readonly index: number;
  /** Cosin giữa câu hỏi của em và câu hỏi trong bộ, 0 (không chung từ nào) tới 1 (giống hệt). */
  readonly score: number;
}

export interface SharedTerm {
  readonly term: string;
  /** Phần đóng góp của từ này vào độ tương đồng; cộng các phần lại được đúng điểm cosin. */
  readonly contribution: number;
}

/** Âm tiết đơn và cụm 2 âm tiết, như studio văn bản. */
export const RETRIEVAL_NGRAM = 2;
/** Dưới mức này chatbot nói chưa biết. */
export const DEFAULT_MIN_SCORE = 0.25;

/**
 * Từ để hỏi và hư từ hay gặp trong câu hỏi tiếng Việt. Chúng xuất hiện ở rất nhiều câu nên làm hai câu
 * khác chủ đề trông giống nhau ("có… không"). Bỏ chúng đi thì máy so bằng các từ mang nội dung.
 */
export const QUESTION_WORDS: readonly string[] = [
  'có', 'không', 'được', 'thì', 'là', 'gì', 'nào', 'ai', 'ở', 'đâu', 'mấy', 'khi', 'lúc', 'em', 'mình',
  'của', 'và', 'vào', 'những', 'các', 'nên', 'làm', 'sao', 'thế', 'bao', 'nhiêu', 'cho', 'với', 'này', 'đó', 'ạ', 'à', 'nhé', 'vậy',
];

function termsFor(text: string, stopWords: ReadonlySet<string>): string[] {
  return ngrams(tokenize(text).filter((t) => !stopWords.has(t)), RETRIEVAL_NGRAM);
}

export function buildIndex(pairs: readonly QaPair[], stopWords: readonly string[] = []): RetrievalIndex {
  const stop = new Set(stopWords);
  const docs = pairs.map((p) => termsFor(p.question, stop));
  const vocab = fitVocabulary(docs);
  const idf = inverseDocumentFrequency(vocab);
  return { pairs, stopWords: stop, vocab, idf, vectors: docs.map((terms) => tfidfVector(countVector(vocab, terms), idf)) };
}

export function queryVector(index: RetrievalIndex, query: string): number[] {
  return tfidfVector(countVector(index.vocab, termsFor(query, index.stopWords)), index.idf);
}

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, v, i) => s + v * (b[i] ?? 0), 0);

/** Mọi câu hỏi trong bộ, sắp từ gần nhất tới xa nhất (bằng điểm thì câu đứng trước thắng). */
export function rankMatches(index: RetrievalIndex, query: string): Match[] {
  const q = queryVector(index, query);
  return index.vectors.map((v, i) => ({ index: i, score: dot(q, v) })).sort((a, b) => b.score - a.score || a.index - b.index);
}

export type Reply = { readonly kind: 'answer'; readonly match: Match; readonly answer: string } | { readonly kind: 'unknown'; readonly best: Match | null };

/** Câu trả lời của chatbot: câu gần nhất nếu đủ gần, ngược lại là "chưa biết". */
export function reply(index: RetrievalIndex, query: string, minScore = DEFAULT_MIN_SCORE): Reply {
  const best = rankMatches(index, query)[0] ?? null;
  if (!best || best.score < minScore) return { kind: 'unknown', best };
  return { kind: 'answer', match: best, answer: index.pairs[best.index]?.answer ?? '' };
}

/** Các từ chung giữa câu của em và một câu hỏi trong bộ, kèm phần đóng góp vào điểm cosin (lớn trước). */
export function sharedTerms(index: RetrievalIndex, query: string, target: number): SharedTerm[] {
  const q = queryVector(index, query);
  const v = index.vectors[target] ?? [];
  return index.vocab.terms
    .map((term, i) => ({ term, contribution: (q[i] ?? 0) * (v[i] ?? 0) }))
    .filter((s) => s.contribution > 0)
    .sort((a, b) => b.contribution - a.contribution);
}

/** Từ trong câu của em mà bộ hỏi–đáp chưa từng gặp: máy không hiểu những từ này. */
export function unknownTerms(index: RetrievalIndex, query: string): string[] {
  return [...new Set(tokenize(query).filter((t) => !index.stopWords.has(t) && !index.vocab.index.has(t)))];
}
