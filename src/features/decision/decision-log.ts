/**
 * "Con người quyết định" ở bước Sử dụng. Máy chỉ gợi ý (lớp + độ tin cậy); học sinh chốt câu trả lời cuối.
 * Hai cách dùng:
 * - review: duyệt kết quả, học sinh đồng ý hoặc sửa gợi ý của máy;
 * - hunt: săn lỗi, học sinh cố tìm mẫu làm máy đoán sai và ghi lại đã thử gì.
 */
export type DecisionMode = 'review' | 'hunt';

export interface Decision {
  /** Lớp máy gợi ý (lớp có xác suất cao nhất). */
  readonly suggested: number;
  /** Xác suất của lớp máy gợi ý, 0–1. */
  readonly confidence: number;
  /** Duyệt: lớp học sinh chốt. Săn lỗi: đáp án đúng học sinh ghi. */
  readonly final: number;
  /** Săn lỗi: em đã thử gì (đổi ánh sáng, gõ câu mỉa mai…). */
  readonly tried?: string;
  /** Mẫu đã đưa vào máy (câu, giá trị các cột…), rút gọn để đọc lại trong sổ tay. */
  readonly sample?: string;
}

export const DEFAULT_THRESHOLD = 0.8;
export const HUNT_GOAL = 3;
export const MAX_DECISIONS = 50;
export const TRIED_MAX_LENGTH = 200;
export const SAMPLE_MAX_LENGTH = 80;

/** Rút gọn mô tả mẫu cho nhật ký: gộp khoảng trắng, cắt bớt và thêm dấu "…". */
export function shortSample(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > SAMPLE_MAX_LENGTH ? `${flat.slice(0, SAMPLE_MAX_LENGTH - 1)}…` : flat;
}

/** Gợi ý của máy từ một vector xác suất; null khi chưa có xác suất. */
export function suggestionOf(proba: readonly number[]): { readonly suggested: number; readonly confidence: number } | null {
  if (proba.length === 0) return null;
  let best = 0;
  proba.forEach((p, k) => {
    if (p > (proba[best] ?? -Infinity)) best = k;
  });
  return { suggested: best, confidence: proba[best] ?? 0 };
}

export const isOverridden = (d: Decision) => d.final !== d.suggested;

export interface ReviewSummary {
  readonly total: number;
  /** Máy dưới ngưỡng tin cậy: phải để người quyết định. */
  readonly unsure: number;
  /** Học sinh chốt khác gợi ý của máy. */
  readonly overridden: number;
  /** Máy trên ngưỡng tin cậy mà học sinh vẫn phải sửa: chắc chắn chưa chắc đã đúng. */
  readonly confidentWrong: number;
}

export function summarizeReview(decisions: readonly Decision[], threshold: number): ReviewSummary {
  return {
    total: decisions.length,
    unsure: decisions.filter((d) => d.confidence < threshold).length,
    overridden: decisions.filter(isOverridden).length,
    confidentWrong: decisions.filter((d) => d.confidence >= threshold && isOverridden(d)).length,
  };
}

export interface HuntSummary {
  readonly tries: number;
  /** Số lần máy đoán sai (lừa được máy). */
  readonly fooled: number;
  /** Trong số đó, máy vẫn trên ngưỡng tin cậy. */
  readonly fooledConfident: number;
}

export function summarizeHunt(decisions: readonly Decision[], threshold: number): HuntSummary {
  const fooled = decisions.filter(isOverridden);
  return { tries: decisions.length, fooled: fooled.length, fooledConfident: fooled.filter((d) => d.confidence >= threshold).length };
}

/** Thêm một quyết định, giữ tối đa MAX_DECISIONS quyết định mới nhất. */
export function addDecision(decisions: readonly Decision[], decision: Decision): Decision[] {
  return [...decisions, decision].slice(-MAX_DECISIONS);
}
