import { useEffect, useMemo } from 'react';
import { LoaderCircle } from '@/ui/icons';

/** Dòng "máy đang đoán" ở cột Xem thử: mô hình cần vài giây cho lần đầu, người dùng phải thấy máy đang chạy. */
export function PreviewBusy({ label }: { readonly label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted">
      <LoaderCircle className="shrink-0 animate-spin text-primary" />
      {label}
    </p>
  );
}

/** URL tạm cho một tệp người dùng vừa chọn; thu hồi khi đổi tệp hoặc rời trang. */
export function useFileUrl(file: Blob | null): string | null {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}
