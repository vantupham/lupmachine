import type { ClaimKind, VerifyCase } from '@/content/ethics/verify';

/** Đánh dấu của học sinh: chỉ số câu → loại em chọn. Câu chưa đánh dấu thì không có trong bảng. */
export type ClaimMarks = Readonly<Record<number, ClaimKind>>;

export interface VerifyScore {
  readonly correct: number;
  readonly total: number;
  /** Số lỗi cài sẵn (sai sự thật, nguồn bịa) em đã bắt được. */
  readonly caught: number;
  readonly planted: number;
}

/** Chấm một câu trả lời: mỗi câu một điểm, câu hỏi "bỏ sót" (nếu có) thêm một điểm. */
export function scoreCase(item: VerifyCase, marks: ClaimMarks, missingChoice: number | null): VerifyScore {
  const claimHits = item.claims.filter((c, i) => marks[i] === c.kind).length;
  const plantedIdx = item.claims.flatMap((c, i) => (c.kind === 'ok' ? [] : [i]));
  const missingHit = item.missing && missingChoice === item.missing.answerIndex ? 1 : 0;
  return {
    correct: claimHits + missingHit,
    total: item.claims.length + (item.missing ? 1 : 0),
    caught: plantedIdx.filter((i) => marks[i] === item.claims[i]?.kind).length,
    planted: plantedIdx.length,
  };
}

/** Đủ dữ kiện để chấm: mọi câu đã đánh dấu và đã chọn ý bị bỏ sót (nếu có câu hỏi này). */
export function isCaseComplete(item: VerifyCase, marks: ClaimMarks, missingChoice: number | null): boolean {
  return item.claims.every((_, i) => marks[i] !== undefined) && (!item.missing || missingChoice !== null);
}
