/**
 * Tác nhân AI đơn giản: cảm nhận (đầu vào) → mô hình (xác suất từng lớp) → quyết định (luật do học sinh đặt)
 * → hành động. Luật: mỗi lớp một hành động; máy chưa đủ chắc (dưới ngưỡng) thì giao cho người kiểm tra.
 * Tác nhân chỉ hành động khi tình huống đổi, để không lặp một việc liên tục với camera hay micro.
 */

export interface AgentPolicy {
  /** Hành động cho từng lớp, theo thứ tự lớp của mô hình; chuỗi rỗng nghĩa là không làm gì. */
  readonly actions: readonly string[];
  /** Xác suất tối thiểu của lớp cao nhất để tác nhân tự hành động, 0–1. */
  readonly threshold: number;
}

export type DecisionReason = 'rule' | 'unsure' | 'no-action';

export interface AgentDecision {
  readonly classIndex: number;
  readonly confidence: number;
  readonly reason: DecisionReason;
  /** Hành động của luật khớp; null khi giao cho người hoặc không làm gì. */
  readonly action: string | null;
}

export const DEFAULT_AGENT_THRESHOLD = 0.7;
export const ACTION_MAX_LENGTH = 60;
export const MAX_LOG = 30;

export function decide(policy: AgentPolicy, probabilities: readonly number[]): AgentDecision | null {
  if (probabilities.length === 0) return null;
  let best = 0;
  probabilities.forEach((p, k) => {
    if (p > (probabilities[best] ?? -Infinity)) best = k;
  });
  const confidence = probabilities[best] ?? 0;
  if (confidence < policy.threshold) return { classIndex: best, confidence, reason: 'unsure', action: null };
  const action = policy.actions[best]?.trim() ?? '';
  return action ? { classIndex: best, confidence, reason: 'rule', action } : { classIndex: best, confidence, reason: 'no-action', action: null };
}

/**
 * Tình huống là điều máy thấy: lớp nào, và đủ chắc hay chưa. Cùng tình huống thì tác nhân không làm lại;
 * sửa chữ của hành động cũng không phải tình huống mới (không ghi từng chữ đang gõ vào nhật ký).
 */
export function situationKey(decision: AgentDecision | null): string {
  return decision ? `${decision.classIndex}|${decision.reason === 'unsure' ? 'unsure' : 'sure'}` : '';
}

export function isSameSituation(a: AgentDecision | null, b: AgentDecision | null): boolean {
  return situationKey(a) === situationKey(b);
}

export interface LogEntry {
  readonly id: number;
  readonly decision: AgentDecision;
}

/** Ghi một quyết định vào nhật ký nếu tình huống đổi; giữ MAX_LOG dòng mới nhất. */
export function logDecision(log: readonly LogEntry[], decision: AgentDecision | null): readonly LogEntry[] {
  if (!decision) return log;
  const last = log.at(-1);
  if (last && isSameSituation(last.decision, decision)) return log;
  return [...log, { id: (last?.id ?? 0) + 1, decision }].slice(-MAX_LOG);
}
