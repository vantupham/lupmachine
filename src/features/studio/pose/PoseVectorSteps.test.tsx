import '@/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { packKeypoints } from '@/core/pose/features';
import type { Keypoint } from '@/core/pose/detectors';
import type { ClassRecord, PoseSampleRecord } from '@/storage/db';
import { PoseVectorSteps } from './PoseVectorSteps';

/** Hông giữa (100, 200), vai giữa (100, 100): thước 100 px. Cổ tay trái (150, 150), mũi mờ. */
function body(): Keypoint[] {
  const k: Keypoint[] = Array.from({ length: 17 }, () => ({ x: 100, y: 150, score: 0.9 }));
  k[0] = { x: 100, y: 60, score: 0.1 };
  k[5] = { x: 80, y: 100, score: 0.9 };
  k[6] = { x: 120, y: 100, score: 0.9 };
  k[9] = { x: 150, y: 150, score: 0.9 };
  k[11] = { x: 90, y: 200, score: 0.9 };
  k[12] = { x: 110, y: 200, score: 0.9 };
  return k;
}

const CLASSES: ClassRecord[] = [{ id: 'c1', projectId: 'p', name: 'Giơ tay', order: 0, createdAt: '' }];
const sample = (id: string, keypoints: Keypoint[]): PoseSampleRecord => ({
  id, projectId: 'p', classId: 'c1', kind: 'body', source: 'upload', keypoints: packKeypoints(keypoints), width: 300, height: 300, createdAt: '', seq: 0,
});

const next = () => userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));

describe('PoseVectorSteps', () => {
  test('đi hết 5 chặng với số thật của khớp đang theo dấu', async () => {
    render(<PoseVectorSteps kind="body" classes={CLASSES} poses={[sample('a', body())]} />);

    expect(screen.getByTestId('pose-raw-xy')).toHaveTextContent('cổ tay trái: x = 150 px, y = 150 px');
    expect(screen.getByTestId('joint-ring')).toBeInTheDocument();

    await next();
    expect(screen.getByTestId('pose-frame')).toHaveTextContent('Tâm = (100, 200) px · Thước = 100 px');
    expect(screen.getByTestId('pose-ruler')).toBeInTheDocument();

    await next();
    expect(screen.getByTestId('pose-joint-formula')).toHaveTextContent('x′ = (150 − 100) ÷ 100 = 0,5 → ô 19');
    expect(screen.getByTestId('pose-joint-formula')).toHaveTextContent('y′ = (150 − 200) ÷ 100 = -0,5 → ô 20');

    await next();
    expect(screen.getByTestId('pose-blurred')).toHaveTextContent('mũi (0,1) → ô 1 = 0, ô 2 = 0');

    await next();
    const cells = within(screen.getByRole('list', { name: 'Vector của tư thế, 34 ô' })).getAllByTestId('vector-cell');
    expect(cells).toHaveLength(34);
    fireEvent.mouseEnter(cells[18]!);
    expect(screen.getByTestId('pose-cell-source')).toHaveTextContent('Ô 19 = 0,5: tọa độ cổ tay trái x.');
  });

  test('đổi khớp theo dấu thì phép tính đổi theo; khớp mờ được báo', async () => {
    render(<PoseVectorSteps kind="body" classes={CLASSES} poses={[sample('a', body())]} />);

    await userEvent.selectOptions(screen.getByLabelText('Khớp đang theo dấu'), 'mũi');
    await next();
    await next();
    expect(screen.getByTestId('pose-joint-formula')).toHaveTextContent('Khớp này mờ (độ tin cậy 0,1)');
  });

  test('không chuẩn hóa được thì báo lỗi thay cho các chặng', () => {
    const k = body();
    k[11] = { x: 90, y: 200, score: 0 };
    render(<PoseVectorSteps kind="body" classes={CLASSES} poses={[sample('a', k)]} />);

    expect(screen.getByRole('alert')).toHaveTextContent('không thấy rõ vai và hông');
    expect(screen.queryByTestId('vector-stepper')).not.toBeInTheDocument();
  });
});
