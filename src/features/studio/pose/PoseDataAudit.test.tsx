import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { poseDataset } from '@/core/pose/synthetic-poses';
import { useModeStore } from '@/ui/mode-store';
import { useStepDetailsStore } from '@/features/studio/step-details';
import { createTestRepository, renderWithRepositories } from '../../../../tests/setup/render';

// Cả bộ kiểm thử chạy song song thì thông báo sau khi xóa mẫu có thể hiện sau hơn 1 giây mặc định.
configure({ asyncUtilTimeout: 10_000 });

const NAMES = { 'arms-up': 'Giơ hai tay', 'arms-out': 'Dang tay', 'hands-on-hips': 'Chống nạnh', 'arms-down': 'Đứng nghiêm' } as const;

/** Dự án tư thế với bộ mẫu thân người; `burst` thêm bản chụp liên tiếp (gần như y hệt) của mọi tư thế. */
async function openProject({ burst = false } = {}) {
  const repos = createTestRepository();
  const project = await repos.repository.create({ name: 'Phân tích lỗi tư thế', projectType: 'pose' });
  const ids: Record<string, string> = {};
  for (const [pose, name] of Object.entries(NAMES)) ids[pose] = (await repos.dataset.addClass(project.id, name)).id;
  const poses = poseDataset('body');
  const copies = burst ? poses.map((p) => ({ ...p, keypoints: p.keypoints.map((k, j) => ({ ...k, x: k.x + ((j % 3) - 1) * 0.4, y: k.y + ((j % 2) - 0.5) * 0.4 })) })) : [];
  await repos.poses.addPoses(
    [...poses, ...copies].map((p) => ({ projectId: project.id, classId: ids[p.pose] as string, kind: 'body' as const, source: 'webcam' as const, keypoints: p.keypoints, width: 640, height: 480 })),
  );
  renderWithRepositories(`/studio/${project.id}`, repos);
  await screen.findByTestId('pose-count-3');
}

const auditPanel = () => screen.getByTestId('data-audit');
const row = (category: string) => within(auditPanel()).getByTestId(`audit-${category}`);

beforeEach(() => {
  useModeStore.setState({ mode: 'expert' });
  useStepDetailsStore.setState({ isOpen: false });
  window.scrollTo = vi.fn();
});

describe('Phân tích lỗi (Studio tư thế)', () => {
  test('bộ tư thế mẫu: sẵn sàng, không có lỗi nặng, kiểm đủ 8 nhóm', async () => {
    await openProject();
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
    expect(screen.getByText('Đã kiểm 8/8 nhóm')).toBeInTheDocument();
    expect(row('leak')).toHaveAttribute('data-status', 'ok');
  });

  test('chụp liên tiếp: tư thế gần như y hệt nằm ở cả hai tập là rò rỉ (lỗi nặng); xóa mẫu Kiểm tra từ bằng chứng', async () => {
    await openProject({ burst: true });
    expect(screen.getByTestId('pose-count-3')).toHaveTextContent('30 mẫu');
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Cần sửa trước khi dạy máy');
    expect(row('leak')).toHaveAttribute('data-status', 'error');
    expect(within(row('leak')).getByText(/mẫu Kiểm tra gần như y hệt một mẫu Huấn luyện/)).toBeVisible();

    await userEvent.click(within(row('leak')).getByRole('button', { name: /Xem bằng chứng/ }));
    const evidence = within(row('leak'));
    expect(evidence.getAllByText('Huấn luyện').length).toBeGreaterThan(0);
    expect(evidence.getAllByRole('img').length).toBeGreaterThanOrEqual(2);
    await userEvent.click(evidence.getAllByRole('button', { name: 'Xóa mẫu này' })[0]!);
    expect(await screen.findByText('Đã xóa mẫu. Phân tích lại để xem kết quả mới.')).toBeInTheDocument();
    await waitFor(() => expect(within(row('leak')).queryByRole('button', { name: 'Xóa mẫu này' })).not.toBeInTheDocument());
  });

  test('Khám phá: một nút duy nhất dưới khối làm nhanh', async () => {
    useModeStore.setState({ mode: 'explore' });
    useStepDetailsStore.setState({ isOpen: true });
    await openProject();
    expect(screen.getAllByRole('button', { name: 'Phân tích lỗi' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích lỗi' }));
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Sẵn sàng');
  });
});
