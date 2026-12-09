import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useModeStore } from '@/ui/mode-store';
import { useStepDetailsStore } from '@/features/studio/step-details';
import { createTestRepository, renderWithRepositories } from '../../../../tests/setup/render';

// Cả bộ kiểm thử chạy song song thì thông báo có thể hiện sau hơn 1 giây mặc định.
configure({ asyncUtilTimeout: 10_000 });

async function openProject() {
  const repos = createTestRepository();
  const project = await repos.repository.create({ name: 'Phân tích lỗi câu', projectType: 'text' });
  renderWithRepositories(`/studio/${project.id}`, repos);
  await screen.findByRole('heading', { level: 1, name: 'Phân tích lỗi câu' });
  return { repos, projectId: project.id };
}

const KHEN = ['Cơm rất ngon', 'Cô bán hàng vui vẻ', 'Đồ ăn ngon và rẻ', 'Nước mát ngon lắm', 'Bánh mì giòn thơm', 'Canh nóng vừa miệng', 'Chỗ ngồi sạch sẽ', 'Phục vụ nhanh nhẹn', 'Giá cả hợp lý', 'Rau tươi xanh'];
const CHE = ['Cơm nguội lạnh', 'Phải chờ rất lâu', 'Đồ ăn đắt quá', 'Bàn ghế bẩn quá', 'Canh mặn chát', 'Thịt dai khó nhai', 'Ồn ào chật chội', 'Nước uống bị nhạt', 'Hết món từ sớm', 'Khay đựng còn dính dầu'];

/** 21 câu: câu cuối chép lại câu 1 nhưng gắn nhãn ngược lại (cùng một câu, hai nhãn). */
function conflictCsv(): string {
  const rows = [...KHEN.map((s) => `khen,${s}`), ...CHE.map((s) => `chê,${s}`), `chê,${KHEN[0]}`];
  return ['nhãn,văn bản', ...rows].join('\n');
}

const auditPanel = () => screen.getByTestId('data-audit');
const row = (category: string) => within(auditPanel()).getByTestId(`audit-${category}`);

beforeEach(() => {
  useModeStore.setState({ mode: 'expert' });
  useStepDetailsStore.setState({ isOpen: false });
  window.scrollTo = vi.fn();
});

describe('Phân tích lỗi (Studio văn bản)', () => {
  test('bộ câu mẫu căng tin: sẵn sàng, kiểm đủ 8 nhóm', async () => {
    await openProject();
    await userEvent.click(screen.getByRole('button', { name: /Góp ý căng tin/ }));
    await screen.findByTestId('text-size');

    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
    expect(screen.getByText('Đã kiểm 8/8 nhóm')).toBeInTheDocument();
    expect(row('label')).toHaveAttribute('data-status', 'ok');
  });

  test('ghi phiếu vào Sổ tay: ghi chép riêng, phân tích lại thì ghi đè bản cũ', async () => {
    const { repos, projectId } = await openProject();
    await userEvent.click(screen.getByRole('button', { name: /Góp ý căng tin/ }));
    await screen.findByTestId('text-size');
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));

    await userEvent.click(within(auditPanel()).getByRole('button', { name: 'Ghi vào Sổ tay' }));
    expect(await within(auditPanel()).findByText('Đã ghi phiếu vào Sổ tay. Bản in sổ tay và bài nộp có phiếu này.')).toBeInTheDocument();
    const notes = await repos.notebook.list(projectId);
    expect(notes.map((n) => n.step)).toEqual(['data-audit']);
    expect(notes[0]?.text.split('\n')[0]).toBe('Sẵn sàng · Đã kiểm 8/8 nhóm');

    // phân tích lại: thông báo "đã ghi" của phiếu cũ không hiện nữa
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lại' }));
    expect(within(auditPanel()).queryByText(/Đã ghi phiếu vào Sổ tay/)).not.toBeInTheDocument();
    await userEvent.click(within(auditPanel()).getByRole('button', { name: 'Ghi vào Sổ tay' }));
    await within(auditPanel()).findByText(/Đã ghi phiếu vào Sổ tay/);
    expect(await repos.notebook.list(projectId)).toHaveLength(1);
  });

  test('cùng một câu gắn hai nhãn: báo sai nhãn, xóa câu rồi hoàn tác', async () => {
    await openProject();
    const file = new File([conflictCsv()], 'cang-tin.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByLabelText('Chọn tệp…'), file);
    expect(await screen.findByTestId('text-size')).toHaveTextContent('21 câu · 2 nhóm');

    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(row('label')).not.toHaveAttribute('data-status', 'ok');
    if (row('label').querySelector('[aria-expanded="false"]')) await userEvent.click(within(row('label')).getByRole('button', { name: /Sai nhãn/ }));
    expect(within(row('label')).getByText(/1 câu được gắn nhiều nhãn khác nhau, ví dụ “Cơm rất ngon” \(khen \/ chê\)/)).toBeInTheDocument();

    await userEvent.click(within(row('label')).getByRole('button', { name: 'Xem bằng chứng (2)' }));
    await userEvent.click(within(row('label')).getByRole('button', { name: 'Xóa câu 21' }));
    expect(await screen.findByText('Đã xóa câu 21.')).toBeInTheDocument();
    expect(await screen.findByTestId('text-size')).toHaveTextContent('20 câu · 2 nhóm');
    expect(screen.getByText('Dữ liệu đã đổi. Phân tích lại để xem kết quả mới.')).toBeInTheDocument();
    expect(within(row('label')).queryByRole('button', { name: /Xóa câu/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    await waitFor(() => expect(screen.getByTestId('text-size')).toHaveTextContent('21 câu · 2 nhóm'));
  });

  test('Khám phá: một nút duy nhất dưới khối làm nhanh', async () => {
    useModeStore.setState({ mode: 'explore' });
    useStepDetailsStore.setState({ isOpen: true });
    await openProject();
    await userEvent.click(screen.getAllByRole('button', { name: /Góp ý căng tin/ })[0]!);
    await screen.findByTestId('text-size');
    expect(screen.getAllByRole('button', { name: 'Phân tích lỗi' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
  });
});
