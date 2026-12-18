import type { ReactNode } from 'react';
import { Trash2, X } from '@/ui/icons';

interface DeleteClassButtonProps {
  readonly label: string;
  readonly title: string;
  readonly disabled?: boolean;
  readonly onClick: () => void;
  /** Icon thay cho thùng rác (ví dụ xóa hết ảnh của lớp mà vẫn giữ lớp). */
  readonly icon?: ReactNode;
}

/** Thùng rác cạnh số mẫu của một lớp ở cột 1 "Dạy máy trong 3 bước" (người gọi hỏi lại trước khi xóa). */
export function DeleteClassButton({ label, title, disabled = false, onClick, icon }: DeleteClassButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={title}
      className="rounded p-1 text-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:pointer-events-none disabled:opacity-50"
    >
      {icon ?? <Trash2 />}
    </button>
  );
}

interface DeletableThumbProps {
  readonly deleteLabel: string;
  readonly deleteTitle: string;
  readonly disabled?: boolean;
  readonly onDelete: () => void;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * Một mẫu thu nhỏ (ảnh, sóng âm, khung xương, câu) có nút xóa (dấu X) ở góc:
 * hiện khi rê chuột / đưa phím Tab tới; màn hình cảm ứng thì luôn hiện.
 */
export function DeletableThumb({ deleteLabel, deleteTitle, disabled = false, onDelete, className = '', children }: DeletableThumbProps) {
  return (
    <li className={`group relative overflow-hidden rounded-sm border border-rule ${className}`}>
      {children}
      <button
        type="button"
        disabled={disabled}
        onClick={onDelete}
        aria-label={deleteLabel}
        title={deleteTitle}
        className="absolute top-0 right-0 flex size-4 items-center justify-center rounded-bl-sm bg-ink/75 text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-danger focus-visible:opacity-100 disabled:hidden [@media(hover:none)]:opacity-100"
      >
        <X />
      </button>
    </li>
  );
}
