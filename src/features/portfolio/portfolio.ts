import type { SheetInput } from '@/core/export/xlsx';
import type { StoredSubmission } from '@/storage/repositories/submission-repository';
import { rubricTotal } from '@/storage/schemas/assignment';
import { gradeTotal, gradingMode, LEVELS, overallLevel, type Level } from '@/storage/schemas/grade';
import type { AiUse, Reflection } from '@/storage/schemas/student-work';

/** Kết quả một bài: điểm số (tổng / tối đa) hoặc mức chung kèm mức từng tiêu chí. null: chưa chấm đủ. */
export type PortfolioResult =
  | { readonly kind: 'points'; readonly total: number | null; readonly max: number }
  | {
      readonly kind: 'levels';
      readonly overall: Level | null;
      readonly criteria: readonly { readonly criterion: string; readonly level: number | null }[];
    };

export interface PortfolioEntry {
  readonly submissionId: string;
  readonly assignmentId: string;
  readonly title: string;
  readonly submittedAt: string;
  /** Các bạn cùng nhóm trong bài nộp này (không gồm học sinh của hồ sơ). */
  readonly groupMembers: readonly string[];
  readonly result: PortfolioResult;
  readonly comment: string;
  readonly aiUse?: AiUse;
  readonly reflection?: Reflection;
}

export interface StudentPortfolio {
  readonly key: string;
  readonly name: string;
  readonly className: string;
  readonly entries: readonly PortfolioEntry[];
}

const collator = new Intl.Collator('vi');
const tidy = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ');
const normalize = (text: string) => tidy(text).toLocaleLowerCase('vi');

/** Ô "Họ tên học sinh" của bài nhóm: "An, Bình; Chi" → từng bạn. */
export function splitStudents(text: string): string[] {
  return text
    .split(/[,;\n&]/)
    .map(tidy)
    .filter((name) => name !== '');
}

function resultOf(s: StoredSubmission): PortfolioResult {
  const { assignment } = s.submission;
  if (gradingMode(assignment) === 'levels') {
    return {
      kind: 'levels',
      overall: overallLevel(s.grade.scores),
      criteria: assignment.rubric.map((c, i) => ({ criterion: c.criterion, level: s.grade.scores[i] ?? null })),
    };
  }
  return { kind: 'points', total: gradeTotal(s.grade), max: rubricTotal(assignment.rubric) };
}

function entryOf(s: StoredSubmission, name: string, members: readonly string[]): PortfolioEntry {
  const { assignment, aiUse, reflection } = s.submission;
  return {
    submissionId: s.id,
    assignmentId: assignment.id,
    title: assignment.title,
    submittedAt: s.submission.submittedAt,
    groupMembers: members.filter((m) => normalize(m) !== normalize(name)),
    result: resultOf(s),
    comment: s.grade.comment,
    ...(aiUse ? { aiUse } : {}),
    ...(reflection ? { reflection } : {}),
  };
}

const byTime = (a: StoredSubmission, b: StoredSubmission) => a.submission.submittedAt.localeCompare(b.submission.submittedAt);

/**
 * Hồ sơ từng học sinh qua mọi bài tập đã nhận. Khóa: họ tên + lớp (bỏ khác biệt hoa thường, khoảng trắng);
 * bài nhóm được ghi vào hồ sơ của từng bạn. Tên hiển thị theo bài nộp sớm nhất.
 */
export function buildPortfolios(submissions: readonly StoredSubmission[]): StudentPortfolio[] {
  const byKey = new Map<string, { name: string; className: string; entries: PortfolioEntry[] }>();
  for (const s of [...submissions].sort(byTime)) {
    const members = splitStudents(s.submission.submitter.students);
    const className = tidy(s.submission.submitter.className);
    for (const name of members) {
      const key = `${normalize(name)}|${normalize(className)}`;
      const current = byKey.get(key) ?? { name, className, entries: [] };
      byKey.set(key, { ...current, entries: [...current.entries, entryOf(s, name, members)] });
    }
  }
  return [...byKey.entries()]
    .map(([key, p]) => ({ key, ...p }))
    .sort((a, b) => collator.compare(a.className, b.className) || collator.compare(a.name, b.name));
}

export function classNames(submissions: readonly StoredSubmission[]): string[] {
  const names = new Set(submissions.map((s) => tidy(s.submission.submitter.className)));
  return [...names].sort(collator.compare);
}

export interface CriterionLevelRow {
  readonly criterion: string;
  readonly counts: Readonly<Record<Level, number>>;
}

const emptyCounts = (): Record<Level, number> => ({ 1: 0, 2: 0, 3: 0 });

/**
 * Báo cáo lớp theo tiêu chí: gộp các bài chấm theo mức, tiêu chí trùng tên (bỏ hoa thường) gộp chung.
 * Mỗi học sinh trong bài nhóm được tính một lần; tiêu chí chưa chấm không tính.
 */
export function criteriaReport(submissions: readonly StoredSubmission[]): CriterionLevelRow[] {
  const rows = new Map<string, { criterion: string; counts: Record<Level, number> }>();
  for (const s of submissions) {
    const { assignment } = s.submission;
    if (gradingMode(assignment) !== 'levels') continue;
    const people = Math.max(1, splitStudents(s.submission.submitter.students).length);
    assignment.rubric.forEach((c, i) => {
      const level = s.grade.scores[i];
      const key = normalize(c.criterion);
      const row = rows.get(key) ?? { criterion: tidy(c.criterion), counts: emptyCounts() };
      const counts = LEVELS.includes(level as Level) ? { ...row.counts, [level as Level]: row.counts[level as Level] + people } : row.counts;
      rows.set(key, { ...row, counts });
    });
  }
  return [...rows.values()].filter((r) => LEVELS.some((l) => r.counts[l] > 0));
}

export interface PortfolioLabels {
  readonly index: string;
  readonly name: string;
  readonly className: string;
  readonly level: (level: Level) => string;
  readonly notGraded: string;
  readonly notSubmitted: string;
  readonly formatNumber: (value: number) => string;
}

function resultText(result: PortfolioResult, labels: PortfolioLabels): string {
  if (result.kind === 'levels') return result.overall === null ? labels.notGraded : labels.level(result.overall);
  return result.total === null ? labels.notGraded : `${labels.formatNumber(result.total)}/${labels.formatNumber(result.max)}`;
}

/** Bảng tổng hợp hồ sơ: mỗi học sinh một dòng, mỗi bài tập một cột (theo thời gian nộp sớm nhất). */
export function portfolioSheet(portfolios: readonly StudentPortfolio[], sheetName: string, labels: PortfolioLabels): SheetInput {
  const columns = new Map<string, { title: string; firstAt: string }>();
  for (const entry of portfolios.flatMap((p) => p.entries)) {
    const current = columns.get(entry.assignmentId);
    if (!current || entry.submittedAt < current.firstAt) columns.set(entry.assignmentId, { title: entry.title, firstAt: entry.submittedAt });
  }
  const ordered = [...columns.entries()].sort((a, b) => a[1].firstAt.localeCompare(b[1].firstAt));
  const rows = portfolios.map((p, i) => [
    i + 1,
    p.name,
    p.className,
    ...ordered.map(([id]) => {
      const entry = p.entries.filter((e) => e.assignmentId === id).at(-1);
      return entry ? resultText(entry.result, labels) : labels.notSubmitted;
    }),
  ]);
  return {
    sheetName,
    header: [labels.index, labels.name, labels.className, ...ordered.map(([, c]) => c.title)],
    rows,
    widths: [5, 28, 8, ...ordered.map(([, c]) => Math.min(30, Math.max(12, c.title.length)))],
  };
}
