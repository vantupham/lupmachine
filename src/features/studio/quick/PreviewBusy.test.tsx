import { render, renderHook, screen } from '@testing-library/react';
import { PreviewBusy, useFileUrl } from './PreviewBusy';

describe('PreviewBusy', () => {
  test('là vùng trạng thái để trình đọc màn hình báo "đang đoán"', () => {
    render(<PreviewBusy label="Máy đang đoán…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Máy đang đoán…');
  });
});

describe('useFileUrl', () => {
  test('không có tệp thì không tạo URL; đổi tệp thì thu hồi URL cũ', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { result, rerender, unmount } = renderHook(({ file }: { file: Blob | null }) => useFileUrl(file), { initialProps: { file: null as Blob | null } });
    expect(result.current).toBeNull();

    rerender({ file: new Blob(['a']) });
    const first = result.current;
    expect(first).toMatch(/^blob:/);

    rerender({ file: new Blob(['b']) });
    expect(result.current).not.toBe(first);
    expect(revoke).toHaveBeenCalledWith(first);

    unmount();
    expect(revoke).toHaveBeenCalledWith(result.current);
    revoke.mockRestore();
  });
});
