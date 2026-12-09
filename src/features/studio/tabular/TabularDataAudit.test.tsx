import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useModeStore } from '@/ui/mode-store';
import { useStepDetailsStore } from '@/features/studio/step-details';
import { createTestRepository, renderWithRepositories } from '../../../../tests/setup/render';

// Cả bộ kiểm thử chạy song song thì thông báo có thể hiện sau hơn 1 giây mặc định.
configure({ asyncUtilTimeout: 10_000 });

async function openProject() {
  const repos = createTestRepository();
  const project = await repos.repository.create({ name: 'Phân tích lỗi bảng', projectType: 'tabular' });
  renderWithRepositories(`/studio/${project.id}`, repos);
  await screen.findByRole('heading', { level: 1, name: 'Phân tích lỗi bảng' });
}

/** Bảng 40 dòng: cột số thứ tự trên bảng xếp theo lớp, một ô chữ gõ nhầm trong cột số. */
function plantedCsv(): string {
  const rows = Array.from({ length: 40 }, (_, i) => {
    const isBig = i >= 20;
    const size = i === 5 ? '3.5cm' : String((isBig ? 20 : 5) + (i % 7) / 2);
    return `${i + 1},${size},${isBig ? 'to' : 'nhỏ'}`;
  });
  return ['STT,Cỡ,Loại', ...rows].join('\n');
}

const auditPanel = () => screen.getByTestId('data-audit');
const row = (category: string) => within(auditPanel()).getByTestId(`audit-${category}`);

beforeEach(() => {
  useModeStore.setState({ mode: 'expert' });
  useStepDetailsStore.setState({ isOpen: false });
  window.scrollTo = vi.fn();
});

describe('Phân tích lỗi (Studio bảng số)', () => {
  test('Iris: phiếu 8 nhóm, nghi gắn nhầm dòng 84, xóa dòng rồi hoàn tác', async () => {
    await openProject();
    await userEvent.click(screen.getByRole('button', { name: /Hoa diên vĩ/ }));
    await screen.findByTestId('table-size');

    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
    expect(screen.getByText('Đã kiểm 8/8 nhóm')).toBeInTheDocument();
    expect(within(auditPanel()).getAllByRole('listitem').filter((li) => li.dataset.status !== undefined)).toHaveLength(8);
    expect(row('label')).toHaveAttribute('data-status', 'warn');
    expect(row('missing')).toHaveAttribute('data-status', 'ok');

    await userEvent.click(within(row('label')).getByRole('button', { name: /Sai nhãn/ }));
    expect(within(row('label')).getByText(/Ví dụ dòng 84 ghi “versicolor”/)).toBeInTheDocument();
    expect(within(row('label')).getByText(/Cách máy kiểm:/)).toBeInTheDocument();
    await userEvent.click(within(row('label')).getByRole('button', { name: 'Xem bằng chứng (2)' }));
    await userEvent.click(within(row('label')).getByRole('button', { name: 'Xóa dòng 84' }));

    expect(await screen.findByText('Đã xóa dòng 84.')).toBeInTheDocument();
    expect(await screen.findByTestId('table-size')).toHaveTextContent('149 dòng × 5 cột');
    expect(screen.getByText('Dữ liệu đã đổi. Phân tích lại để xem kết quả mới.')).toBeInTheDocument();
    // phiếu cũ: số dòng không còn khớp bảng, nên không cho xóa theo bằng chứng cũ
    expect(within(row('label')).queryByRole('button', { name: /Xóa dòng/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(await screen.findByText('150 dòng × 5 cột')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Đã xóa dòng 84.')).not.toBeInTheDocument());
  });

  test('bảng có lỗi cài sẵn: ô chữ trong cột số là lỗi nặng, cột số thứ tự là tín hiệu giả', async () => {
    await openProject();
    fireEvent.change(screen.getByLabelText('Dán bảng'), { target: { value: plantedCsv() } });
    await userEvent.click(screen.getByRole('button', { name: 'Dùng bảng đã dán' }));
    await screen.findByTestId('table-size');

    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Cần sửa trước khi dạy máy');
    expect(row('noise')).toHaveAttribute('data-status', 'error');
    // nhóm lỗi nặng tự mở sẵn
    expect(within(row('noise')).getByText(/Cột Cỡ gần như toàn số nhưng có 1 ô chữ, ví dụ “3.5cm”/)).toBeVisible();
    expect(row('shortcut')).toHaveAttribute('data-status', 'warn');
    // cột "Cỡ" lặng lẽ thành cột chữ nhưng bảng vẫn chuẩn bị được nên các nhóm khác vẫn đo;
    // riêng dịch chuyển phân bố cần ít nhất 10 dòng Kiểm tra (bảng chỉ có 8)
    expect(row('shift')).toHaveAttribute('data-status', 'na');
    expect(within(row('shift')).getAllByText('Cần ít nhất 10 dòng Kiểm tra.')[0]).toBeVisible();
    expect(screen.getByText('Đã kiểm 7/8 nhóm')).toBeInTheDocument();
  });

  test('Khám phá: nút nằm dưới khối làm nhanh, bước 1 không lặp lại phiếu', async () => {
    useModeStore.setState({ mode: 'explore' });
    useStepDetailsStore.setState({ isOpen: true });
    await openProject();
    await userEvent.click(screen.getAllByRole('button', { name: /Hoa diên vĩ/ })[0]!);
    await screen.findByTestId('table-size');
    expect(screen.getAllByRole('button', { name: 'Phân tích lỗi' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
    await userEvent.click(within(row('label')).getByRole('button', { name: /Sai nhãn/ }));
    expect(within(row('label')).queryByText(/Cách máy kiểm:/)).not.toBeInTheDocument();
  });
});
