/**
 * Phiếu ý tưởng (bước 0): học sinh nghĩ về bài toán trước khi thu dữ liệu.
 * Mỗi câu lưu thành một ghi chép riêng trong sổ tay của dự án ("idea-<câu>"),
 * nên đi theo tệp dự án, bản in sổ tay và bài nộp như các ghi chép khác.
 */
export const IDEA_FIELDS = ['problem', 'users', 'need-ai', 'data', 'risk'] as const;
export type IdeaField = (typeof IDEA_FIELDS)[number];

export function ideaStep(field: IdeaField): string {
  return `idea-${field}`;
}

export function filledIdeaCount(textOf: (step: string) => string): number {
  return IDEA_FIELDS.filter((field) => textOf(ideaStep(field)).trim() !== '').length;
}
