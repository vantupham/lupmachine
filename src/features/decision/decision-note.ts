import { HUNT_GOAL, isOverridden, summarizeHunt, summarizeReview, type Decision } from './decision-log';

/** Ghi chép riêng trong sổ tay (như phiếu phân tích lỗi): ghi lại thì thay bản cũ. */
export const HUMAN_REVIEW_NOTE_STEP = 'human-review';
export const ERROR_HUNT_NOTE_STEP = 'error-hunt';

export interface DecisionNoteTexts {
  readonly percent: (value: number) => string;
  readonly reviewTitle: (threshold: string) => string;
  readonly reviewSummary: (s: { total: number; unsure: number; overridden: number; confidentWrong: number }) => string;
  readonly reviewLine: (n: number, machine: string, confidence: string, final: string) => string;
  readonly huntTitle: (s: { fooled: number; tries: number; goal: number }) => string;
  readonly huntLine: (n: number, tried: string, truth: string, machine: string, confidence: string, fooled: boolean) => string;
  readonly huntReason: (reason: string) => string;
}

const name = (classNames: readonly string[], k: number) => classNames[k] ?? `#${k + 1}`;
const withSample = (line: string, d: Decision) => (d.sample ? `${line} · "${d.sample}"` : line);

/** Bản tóm tắt phần duyệt kết quả để ghi vào sổ tay. */
export function reviewNoteText(decisions: readonly Decision[], classNames: readonly string[], threshold: number, x: DecisionNoteTexts): string {
  const summary = summarizeReview(decisions, threshold);
  const lines = decisions.map((d, i) => withSample(x.reviewLine(i + 1, name(classNames, d.suggested), x.percent(d.confidence), name(classNames, d.final)), d));
  return [x.reviewTitle(x.percent(threshold)), x.reviewSummary(summary), ...lines].join('\n');
}

/** Bản tóm tắt phần săn lỗi: từng lần thử, đáp án đúng, máy đoán gì, và lời giải thích của học sinh. */
export function huntNoteText(decisions: readonly Decision[], classNames: readonly string[], threshold: number, reason: string, x: DecisionNoteTexts): string {
  const summary = summarizeHunt(decisions, threshold);
  const lines = decisions.map((d, i) =>
    withSample(x.huntLine(i + 1, d.tried?.trim() || '–', name(classNames, d.final), name(classNames, d.suggested), x.percent(d.confidence), isOverridden(d)), d),
  );
  const tail = reason.trim() ? [x.huntReason(reason.trim())] : [];
  return [x.huntTitle({ fooled: summary.fooled, tries: summary.tries, goal: HUNT_GOAL }), ...lines, ...tail].join('\n');
}
