import { configure, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { soundDataset } from '@/core/audio/synthetic-sounds';
import { useModeStore } from '@/ui/mode-store';
import { useStepDetailsStore } from '@/features/studio/step-details';
import { createTestRepository, renderWithRepositories } from '../../../../tests/setup/render';

/** 48 đoạn âm thanh mẫu (và tính ảnh phổ từng đoạn) chậm khi cả bộ kiểm thử chạy song song. */
const SLOW_TEST_MS = 30_000;
configure({ asyncUtilTimeout: 10_000 });

/** Dự án âm thanh với bộ chuông / còi / trống, thêm `extra` đoạn gần như im lặng vào lớp Chuông. */
async function openProject(silent = 0) {
  const repos = createTestRepository();
  const project = await repos.repository.create({ name: 'Phân tích lỗi âm thanh', projectType: 'audio' });
  const ids: Record<string, string> = {};
  for (const [kind, name] of [['bell', 'Chuông'], ['whistle', 'Còi'], ['drum', 'Trống']] as const) ids[kind] = (await repos.dataset.addClass(project.id, name)).id;
  await repos.audio.addClips(soundDataset(1).map((s) => ({ projectId: project.id, classId: ids[s.kind] as string, source: 'dataset' as const, samples: s.signal })));
  await repos.audio.addClips(Array.from({ length: silent }, () => ({ projectId: project.id, classId: ids.bell as string, source: 'microphone' as const, samples: new Float32Array(16_000).fill(0.001) })));
  renderWithRepositories(`/studio/${project.id}`, repos);
  await screen.findByTestId('clip-count-0');
}

const auditPanel = () => screen.getByTestId('data-audit');
const row = (category: string) => within(auditPanel()).getByTestId(`audit-${category}`);

beforeEach(() => {
  useModeStore.setState({ mode: 'expert' });
  useStepDetailsStore.setState({ isOpen: false });
  window.scrollTo = vi.fn();
});

describe('Phân tích lỗi (Studio âm thanh)', () => {
  test('bộ âm thanh mẫu: sẵn sàng, kiểm đủ 8 nhóm, lời giải thích nói về mẫu', async () => {
    await openProject();
    await userEvent.click(await screen.findByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
    expect(screen.getByText('Đã kiểm 8/8 nhóm')).toBeInTheDocument();
    expect(row('noise')).toHaveTextContent('Không thấy mẫu hỏng hay lệch xa.');
    await userEvent.click(within(row('noise')).getByRole('button', { name: /Nhiễu, ngoại lệ/ }));
    expect(within(row('noise')).getByText(/Đoạn có đỉnh dưới 0,01/)).toBeInTheDocument();
  }, SLOW_TEST_MS);

  test('đoạn im lặng: báo nhiễu, nghe lại và xóa từ bằng chứng', async () => {
    await openProject(1);
    await userEvent.click(await screen.findByRole('button', { name: 'Phân tích lỗi' }));
    expect(row('noise')).toHaveAttribute('data-status', 'warn');
    await userEvent.click(within(row('noise')).getByRole('button', { name: /Nhiễu, ngoại lệ/ }));
    expect(within(row('noise')).getByText('1 đoạn gần như im lặng.')).toBeInTheDocument();
    // đoạn im lặng cũng khác xa các đoạn cùng lớp (ngoại lệ): phát hiện "im lặng" đứng đầu
    await userEvent.click(within(row('noise')).getAllByRole('button', { name: 'Xem bằng chứng (1)' })[0]!);
    expect(within(row('noise')).getByRole('button', { name: 'Nghe một đoạn của lớp “Chuông”' })).toBeInTheDocument();

    await userEvent.click(within(row('noise')).getAllByRole('button', { name: 'Xóa mẫu này' })[0]!);
    expect(await screen.findByText('Đã xóa mẫu. Phân tích lại để xem kết quả mới.')).toBeInTheDocument();
    expect(await screen.findByTestId('clip-count-0')).toHaveTextContent('16 đoạn');
    // phiếu cũ: không cho xóa theo bằng chứng cũ
    expect(within(row('noise')).queryByRole('button', { name: 'Xóa mẫu này' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lại' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
  }, SLOW_TEST_MS);

  test('Khám phá: một nút duy nhất dưới khối làm nhanh', async () => {
    useModeStore.setState({ mode: 'explore' });
    useStepDetailsStore.setState({ isOpen: true });
    await openProject();
    expect(screen.getAllByRole('button', { name: 'Phân tích lỗi' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
    await userEvent.click(within(row('label')).getByRole('button', { name: /Sai nhãn/ }));
    expect(within(row('label')).queryByText(/Cách máy kiểm:/)).not.toBeInTheDocument();
  }, SLOW_TEST_MS);
});
