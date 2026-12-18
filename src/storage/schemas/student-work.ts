import { z } from 'zod';

/**
 * Phần học sinh tự khai khi nộp bài: đã dùng công cụ AI nào, vào việc gì, kiểm chứng ra sao;
 * và phiếu phản tư (mong đợi, thực tế, lần sau). Bản nháp được lưu dần, chỉ kiểm tra đủ khi nộp.
 */
export const STUDENT_WORK_LIMITS = {
  aiTools: 5,
  tool: 80,
  purpose: 300,
  check: 300,
  reflection: 1000,
} as const;

const text = (max: number) => z.string().trim().max(max);
const filled = (max: number) => z.string().trim().min(1).max(max);

export const aiUseEntrySchema = z
  .object({
    tool: filled(STUDENT_WORK_LIMITS.tool),
    purpose: filled(STUDENT_WORK_LIMITS.purpose),
    check: filled(STUDENT_WORK_LIMITS.check),
  })
  .strict();

/** Khai báo đã đủ: không dùng (không có mục nào), hoặc có dùng với ít nhất một công cụ điền đủ 3 ô. */
export const aiUseSchema = z
  .object({
    used: z.boolean(),
    entries: z.array(aiUseEntrySchema).max(STUDENT_WORK_LIMITS.aiTools),
  })
  .strict()
  .refine((d) => (d.used ? d.entries.length > 0 : d.entries.length === 0), { message: 'Khai báo dùng AI chưa khớp' });

export const aiUseDraftSchema = z
  .object({
    /** null: học sinh chưa chọn có hay không. */
    used: z.boolean().nullable(),
    entries: z
      .array(z.object({ tool: text(STUDENT_WORK_LIMITS.tool), purpose: text(STUDENT_WORK_LIMITS.purpose), check: text(STUDENT_WORK_LIMITS.check) }).strict())
      .max(STUDENT_WORK_LIMITS.aiTools),
  })
  .strict();

export const reflectionSchema = z
  .object({
    expected: text(STUDENT_WORK_LIMITS.reflection),
    actual: text(STUDENT_WORK_LIMITS.reflection),
    next: text(STUDENT_WORK_LIMITS.reflection),
  })
  .strict();

export type AiUse = z.infer<typeof aiUseSchema>;
export type AiUseEntry = z.infer<typeof aiUseEntrySchema>;
export type AiUseDraft = z.infer<typeof aiUseDraftSchema>;
export type Reflection = z.infer<typeof reflectionSchema>;

export const REFLECTION_FIELDS = ['expected', 'actual', 'next'] as const;

export const EMPTY_AI_USE: AiUseDraft = { used: null, entries: [] };
export const EMPTY_REFLECTION: Reflection = { expected: '', actual: '', next: '' };
export const EMPTY_AI_ENTRY = { tool: '', purpose: '', check: '' } as const;

/** Bản khai đầy đủ để đưa vào bài nộp; null nếu còn thiếu. Chọn "không dùng" thì bỏ các mục đã gõ. */
export function completeAiUse(draft: AiUseDraft): AiUse | null {
  if (draft.used === null) return null;
  const result = aiUseSchema.safeParse({ used: draft.used, entries: draft.used ? draft.entries : [] });
  return result.success ? result.data : null;
}

export function isReflectionComplete(reflection: Reflection): boolean {
  return REFLECTION_FIELDS.every((field) => reflection[field].trim() !== '');
}

export function parseAiUseDraft(input: unknown): AiUseDraft {
  const result = aiUseDraftSchema.safeParse(input);
  return result.success ? result.data : EMPTY_AI_USE;
}

export function parseReflection(input: unknown): Reflection {
  const result = reflectionSchema.safeParse(input);
  return result.success ? result.data : EMPTY_REFLECTION;
}
