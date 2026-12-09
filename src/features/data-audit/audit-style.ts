import type { CategoryStatus } from '@/core/data-audit/types';

/** Màu theo trạng thái nhóm: Tốt dùng màu chính, Cần xem vàng, Lỗi nặng đỏ, Chưa đo được xám. */
export const STATUS_STYLE: Record<CategoryStatus, { readonly bar: string; readonly text: string }> = {
  ok: { bar: 'bg-primary', text: 'text-primary' },
  warn: { bar: 'bg-warning', text: 'text-ink' },
  error: { bar: 'bg-danger', text: 'text-danger' },
  na: { bar: 'bg-rule', text: 'text-muted' },
};
