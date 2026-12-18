import type { SheetInput } from '@/core/export/xlsx';
import type { AddOutcome, StoredSubmission, SubmissionRepository } from '@/storage/repositories/submission-repository';
import { rubricTotal, type Assignment } from '@/storage/schemas/assignment';
import { gradeTotal, gradingMode, isGraded, LEVELS, overallLevel, type Level } from '@/storage/schemas/grade';
import type { GradingMode, Submission } from '@/storage/schemas/assignment';
import { REFLECTION_FIELDS } from '@/storage/schemas/student-work';
import { getErrorMessage } from '@/ui/error-message';
import { floorPercent } from '@/core/percent';

export interface ImportResult {
  readonly fileName: string;
  readonly outcome: AddOutcome | 'error';
  readonly students?: string;
  readonly message?: string;
}

/** Nhập nhiều tệp .lups: mỗi tệp kiểm tra riêng, tệp hỏng không làm hỏng các tệp còn lại. */
export async function importSubmissionFiles(
  repo: SubmissionRepository,
  files: readonly { readonly name: string; readonly bytes: Uint8Array }[],
): Promise<ImportResult[]> {
  const { decodeSubmissionPackage } = await import('@/storage/classroom/package');
  const results: ImportResult[] = [];
  for (const file of files) {
    try {
      const { submission, project } = decodeSubmissionPackage(file.bytes);
      const { outcome } = await repo.add(submission, project, file.name);
      results.push({ fileName: file.name, outcome, students: submission.submitter.students });
    } catch (error: unknown) {
      results.push({ fileName: file.name, outcome: 'error', message: getErrorMessage(error) });
    }
  }
  return results;
}

/** Độ chính xác trên ngăn Kiểm tra của lần huấn luyện gần nhất (chỉ dự án ảnh có số này), 0–1. */
export function testAccuracy(s: StoredSubmission): number | null {
  return s.submission.summary.latestRun?.testAccuracy ?? null;
}

export interface ClassStats {
  readonly count: number;
  readonly graded: number;
  /** Trung bình tổng điểm của các bài đã chấm đủ. */
  readonly averageTotal: number | null;
  readonly averageAccuracy: number | null;
  /** Chấm theo mức: số bài ở mỗi mức chung (chỉ tính bài đã chấm đủ). Chấm điểm số: null. */
  readonly levelCounts: Readonly<Record<Level, number>> | null;
}

function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

function countLevels(submissions: readonly StoredSubmission[]): Record<Level, number> {
  const levels = submissions.map((s) => overallLevel(s.grade.scores));
  return Object.fromEntries(LEVELS.map((level) => [level, levels.filter((l) => l === level).length])) as Record<Level, number>;
}

export function classStats(submissions: readonly StoredSubmission[], mode: GradingMode = 'points'): ClassStats {
  const totals = submissions.map((s) => gradeTotal(s.grade)).filter((t): t is number => t !== null);
  const accuracies = submissions.map(testAccuracy).filter((a): a is number => a !== null);
  const isLevels = mode === 'levels';
  return {
    count: submissions.length,
    graded: submissions.filter((s) => isGraded(s.grade)).length,
    // Cộng các mức lại không có ý nghĩa: chấm theo mức thì đếm số bài ở từng mức.
    averageTotal: isLevels ? null : mean(totals),
    averageAccuracy: mean(accuracies),
    levelCounts: isLevels ? countLevels(submissions) : null,
  };
}

export interface SheetLabels {
  readonly index: string;
  readonly students: string;
  readonly className: string;
  readonly submittedAt: string;
  readonly includesData: string;
  readonly accuracy: string;
  readonly total: string;
  readonly comment: string;
  readonly yes: string;
  readonly no: string;
  /** Tiêu đề cột mức chung (chấm theo mức). */
  readonly overall: string;
  readonly level: (level: Level) => string;
  readonly aiUse: string;
  readonly aiUseNone: string;
  readonly reflection: string;
  /** Câu hỏi phản tư, cùng thứ tự với REFLECTION_FIELDS. */
  readonly reflectionQuestions: readonly string[];
  readonly formatDate: (iso: string) => string;
}

/** Bảng điểm cả lớp để xuất Excel: mỗi học sinh một dòng, mỗi tiêu chí rubric một cột. */
export function gradeSheet(assignment: Assignment, submissions: readonly StoredSubmission[], labels: SheetLabels): SheetInput {
  const isLevels = gradingMode(assignment) === 'levels';
  const criteria = assignment.rubric.map((c) => (isLevels ? c.criterion : `${c.criterion} (/${c.maxPoints})`));
  const withAiUse = assignment.requireAiUse === true;
  const withReflection = assignment.requireReflection === true;
  const levelName = (value: number | null) => (value === null ? null : labels.level(value as Level));
  const header = [
    labels.index,
    labels.students,
    labels.className,
    labels.submittedAt,
    labels.includesData,
    labels.accuracy,
    ...criteria,
    isLevels ? labels.overall : `${labels.total} (/${rubricTotal(assignment.rubric)})`,
    labels.comment,
    ...(withAiUse ? [labels.aiUse] : []),
    ...(withReflection ? [labels.reflection] : []),
  ];
  const rows = submissions.map((s, i) => {
    const accuracy = testAccuracy(s);
    return [
      i + 1,
      s.submission.submitter.students,
      s.submission.submitter.className,
      labels.formatDate(s.submission.submittedAt),
      s.submission.includesData ? labels.yes : labels.no,
      accuracy === null ? null : floorPercent(accuracy),
      ...(isLevels ? s.grade.scores.map(levelName) : s.grade.scores),
      isLevels ? levelName(overallLevel(s.grade.scores)) : gradeTotal(s.grade),
      s.grade.comment,
      ...(withAiUse ? [aiUseText(s.submission, labels)] : []),
      ...(withReflection ? [reflectionText(s.submission, labels)] : []),
    ];
  });
  const widths = [
    5, 28, 8, 18, 10, 12,
    ...criteria.map((c) => Math.min(30, Math.max(10, c.length))),
    10, 40,
    ...(withAiUse ? [50] : []),
    ...(withReflection ? [60] : []),
  ];
  return { sheetName: assignment.title, header, rows, widths };
}

/** Một ô Excel: "Công cụ: việc dùng (kiểm chứng)" mỗi công cụ một dòng; bài nộp không có khai báo thì trống. */
function aiUseText(submission: Submission, labels: SheetLabels): string | null {
  const { aiUse } = submission;
  if (!aiUse) return null;
  if (!aiUse.used) return labels.aiUseNone;
  return aiUse.entries.map((e) => `${e.tool}: ${e.purpose} (${e.check})`).join('\n');
}

function reflectionText(submission: Submission, labels: SheetLabels): string | null {
  const { reflection } = submission;
  if (!reflection) return null;
  return REFLECTION_FIELDS.map((field, i) => `${labels.reflectionQuestions[i] ?? ''} ${reflection[field]}`.trim()).join('\n');
}
