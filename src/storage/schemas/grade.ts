import { z } from 'zod';
import type { Assignment, GradingMode, RubricCriterion } from './assignment';

export const GRADE_COMMENT_MAX_LENGTH = 1000;

/** Điểm từng tiêu chí (null: chưa chấm) và nhận xét của giáo viên cho một bài nộp. */
export interface Grade {
  readonly scores: readonly (number | null)[];
  readonly comment: string;
}

export const EMPTY_COMMENT = '';

/** Điểm làm tròn tới 0,25 để tránh số lẻ khó đọc như 2,3333. */
export function roundScore(value: number): number {
  return Math.round(value * 4) / 4;
}

/** Chấm theo mức: 1 chưa hoàn thành, 2 hoàn thành, 3 hoàn thành tốt. */
export const LEVEL_COUNT = 3;
export const LEVELS = [1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];

export function gradingMode(assignment: Pick<Assignment, 'grading'>): GradingMode {
  return assignment.grading ?? 'points';
}

/** Rubric chấm theo mức: mỗi tiêu chí tối đa LEVEL_COUNT, luôn có đủ 3 ô mô tả mức. */
export function levelRubric(rubric: readonly RubricCriterion[]): RubricCriterion[] {
  return rubric.map((c) => ({ ...c, maxPoints: LEVEL_COUNT, levels: c.levels ?? ['', '', ''] }));
}

/** Điểm số: bỏ mô tả mức. Theo mức: mỗi tiêu chí tối đa 3 và có đủ 3 ô mô tả. */
export function rubricForMode(rubric: readonly RubricCriterion[], mode: GradingMode): RubricCriterion[] {
  if (mode === 'levels') return levelRubric(rubric);
  return rubric.map((c) => ({ criterion: c.criterion, description: c.description, maxPoints: c.maxPoints }));
}

const isLevel = (s: number): s is Level => Number.isInteger(s) && s >= 1 && s <= LEVEL_COUNT;

/**
 * Mức chung gợi ý: có tiêu chí chưa hoàn thành thì chưa hoàn thành; từ một nửa số tiêu chí
 * hoàn thành tốt thì hoàn thành tốt; còn lại là hoàn thành. Chưa chấm đủ thì null.
 */
export function overallLevel(scores: readonly (number | null)[]): Level | null {
  if (scores.length === 0 || scores.some((s) => s === null || !isLevel(s))) return null;
  if (scores.some((s) => s === 1)) return 1;
  const good = scores.filter((s) => s === LEVEL_COUNT).length;
  return good * 2 >= scores.length ? 3 : 2;
}

/** Schema điểm phụ thuộc rubric: đúng số tiêu chí, mỗi điểm trong [0, điểm tối đa] (theo mức: 1, 2 hoặc 3). */
export function gradeSchema(rubric: readonly RubricCriterion[], mode: GradingMode = 'points') {
  return z
    .object({
      scores: z
        .array(z.number().finite().min(0).nullable())
        .length(rubric.length)
        .refine((scores) => scores.every((s, i) => s === null || s <= (rubric[i]?.maxPoints ?? 0)), { message: 'Điểm vượt quá điểm tối đa của tiêu chí' })
        .refine((scores) => mode === 'points' || scores.every((s) => s === null || isLevel(s)), { message: 'Mức phải là 1, 2 hoặc 3' }),
      comment: z.string().trim().max(GRADE_COMMENT_MAX_LENGTH),
    })
    .strict();
}

export function emptyGrade(rubric: readonly RubricCriterion[]): Grade {
  return { scores: rubric.map(() => null), comment: EMPTY_COMMENT };
}

/** Tổng điểm; null nếu còn tiêu chí chưa chấm. */
export function gradeTotal(grade: Grade): number | null {
  if (grade.scores.some((s) => s === null)) return null;
  return grade.scores.reduce<number>((sum, s) => sum + (s ?? 0), 0);
}

export function isGraded(grade: Grade): boolean {
  return gradeTotal(grade) !== null;
}
