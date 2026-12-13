import { fileSlug } from '@/core/file-name';

/** Tên tệp zip tải về, ví dụ "phan-loai-cau-mo-hinh.zip" (dùng chung cho mọi loại dự án). */
export function packageFileName(project: string): string {
  return `${fileSlug(project)}-mo-hinh.zip`;
}
