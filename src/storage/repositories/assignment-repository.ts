import type { AssignmentRecord, LupDatabase } from '../db';
import { alignAnswers, answersSchema, assignmentSchema, parseAssignment, type Assignment } from '../schemas/assignment';
import {
  aiUseDraftSchema,
  parseAiUseDraft,
  parseReflection,
  reflectionSchema,
  type AiUseDraft,
  type Reflection,
} from '../schemas/student-work';

export interface ProjectAssignment {
  readonly projectId: string;
  readonly assignment: Assignment;
  /** Câu trả lời phiếu thí nghiệm, cùng thứ tự với `assignment.questions`. */
  readonly answers: readonly string[];
  /** Bản nháp khai báo dùng AI (chỉ dùng khi bài tập yêu cầu). */
  readonly aiUse: AiUseDraft;
  /** Phiếu phản tư (chỉ dùng khi bài tập yêu cầu). */
  readonly reflection: Reflection;
  readonly updatedAt: string;
}

/** Phần học sinh tự viết, lưu cùng lúc bằng một nút Lưu. */
export interface StudentWork {
  readonly answers: readonly string[];
  readonly aiUse: AiUseDraft;
  readonly reflection: Reflection;
}

/** Bài tập (từ gói .lupa) gắn với một dự án của học sinh. */
export interface AssignmentRepository {
  get(projectId: string): Promise<ProjectAssignment | null>;
  attach(projectId: string, assignment: Assignment): Promise<void>;
  saveAnswers(projectId: string, answers: readonly string[]): Promise<ProjectAssignment>;
  saveWork(projectId: string, work: StudentWork): Promise<ProjectAssignment>;
}

function toProjectAssignment(record: AssignmentRecord): ProjectAssignment | null {
  const assignment = parseAssignment(record.assignment);
  const answers = answersSchema.safeParse(record.answers);
  if (!assignment || !answers.success) return null;
  return {
    projectId: record.projectId,
    assignment,
    answers: alignAnswers(assignment.questions, answers.data),
    aiUse: parseAiUseDraft(record.aiUse),
    reflection: parseReflection(record.reflection),
    updatedAt: record.updatedAt,
  };
}

export function createDexieAssignmentRepository(db: LupDatabase, now: () => string = () => new Date().toISOString()): AssignmentRepository {
  async function update(projectId: string, change: (current: ProjectAssignment) => StudentWork): Promise<ProjectAssignment> {
    return db.transaction('rw', db.assignments, async () => {
      const record = await db.assignments.get(projectId);
      const current = record ? toProjectAssignment(record) : null;
      if (!current) throw new Error('Dự án này không gắn với bài tập nào');
      const work = change(current);
      const answers = alignAnswers(current.assignment.questions, answersSchema.parse(work.answers));
      const aiUse = aiUseDraftSchema.parse(work.aiUse);
      const reflection = reflectionSchema.parse(work.reflection);
      const updated: AssignmentRecord = { projectId, assignment: current.assignment, answers, aiUse, reflection, updatedAt: now() };
      await db.assignments.put(updated);
      return { ...current, answers, aiUse, reflection, updatedAt: updated.updatedAt };
    });
  }

  return {
    async get(projectId) {
      const record = await db.assignments.get(projectId);
      return record ? toProjectAssignment(record) : null;
    },

    async attach(projectId, input) {
      const assignment = assignmentSchema.parse(input);
      await db.assignments.put({ projectId, assignment, answers: alignAnswers(assignment.questions, []), updatedAt: now() });
    },

    saveAnswers(projectId, answers) {
      return update(projectId, (current) => ({ answers, aiUse: current.aiUse, reflection: current.reflection }));
    },

    saveWork(projectId, work) {
      return update(projectId, () => work);
    },
  };
}
