import '@/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MODEL_INPUT_SIZE, type RgbaImage } from '@/core/image/preprocess';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { ImageVectorSteps } from './ImageVectorSteps';

const CLASSES: ClassRecord[] = [
  { id: 'c1', projectId: 'p', name: 'Mèo', order: 0, createdAt: '' },
  { id: 'c2', projectId: 'p', name: 'Chó', order: 1, createdAt: '' },
];
const image = { bytes: new ArrayBuffer(4), mime: 'image/jpeg', width: 224, height: 224 };
const sample = (id: string, classId: string, split: 'train' | 'test' = 'train'): SampleRecord => ({ id, projectId: 'p', classId, split, source: 'upload', image, createdAt: '' });
const SAMPLES = [sample('a', 'c1'), sample('b', 'c1'), sample('c', 'c2')];
/** a giống b (cùng hướng), khác c. */
const vec = (f: (i: number) => number) => Float32Array.from({ length: 1280 }, (_, i) => f(i));
const FEATURES = new Map([
  ['a', vec((i) => (i % 2 === 0 ? 1 : 0))],
  ['b', vec((i) => (i % 2 === 0 ? 2 : 0))],
  ['c', vec((i) => (i % 2 === 0 ? 0 : 1))],
]);
/** Ảnh một màu (R 255, G 0, B 127). */
const RED: RgbaImage = { width: MODEL_INPUT_SIZE, height: MODEL_INPUT_SIZE, data: new Uint8ClampedArray(MODEL_INPUT_SIZE * MODEL_INPUT_SIZE * 4).map((_, i) => [255, 0, 127, 255][i % 4]!) };

const next = () => userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));

describe('ImageVectorSteps', () => {
  test('đi hết 4 chặng: điểm ảnh, phễu, 1.280 ô, so với ảnh giống nhất', async () => {
    render(<ImageVectorSteps classes={CLASSES} samples={SAMPLES} features={FEATURES} selected={null} onSelect={() => undefined} decode={() => Promise.resolve(RED)} />);

    expect(await screen.findByTestId('pixel-rgb')).toHaveTextContent('R = 255, G = 0, B = 127');
    expect(screen.getByTestId('pixel-normalized')).toHaveTextContent('(1, -1, -0,00392)');
    expect(screen.getByTestId('pixel-total')).toHaveTextContent('224 × 224 × 3 = 150.528');

    await next();
    expect(screen.getByTestId('funnel')).toHaveTextContent('150.528 số');

    await next();
    const cells = within(screen.getByRole('list', { name: 'Ô 1 đến 16 của vector' })).getAllByTestId('vector-cell');
    expect(cells).toHaveLength(16);
    fireEvent.mouseEnter(cells[0]!);
    expect(screen.getByTestId('image-cell-source')).toHaveTextContent('Ô 1 = 1.');
    await userEvent.click(screen.getByRole('button', { name: '16 ô sau' }));
    expect(screen.getByTestId('window-range')).toHaveTextContent('ô 17–32');
    expect(screen.getByTestId('image-cell-source')).toHaveTextContent('16 ô trước / sau');

    await next();
    expect(screen.getByText('Giống nhất: Mèo')).toBeInTheDocument();
    expect(screen.getByTestId('product-terms')).toHaveTextContent('ô 1: 1 × 2 = 2');
    expect(screen.getByTestId('cosine-result')).toHaveTextContent('= 1');
  });

  test('chưa có vector thì nhắc bấm nút trích đặc trưng', () => {
    render(<ImageVectorSteps classes={CLASSES} samples={SAMPLES} features={new Map()} selected={null} onSelect={() => undefined} decode={() => Promise.resolve(RED)} />);
    expect(screen.getByText(/Bấm nút biến ảnh thành số/)).toBeInTheDocument();
  });

  test('giải mã ảnh lỗi thì báo, các chặng khác vẫn xem được', async () => {
    render(<ImageVectorSteps classes={CLASSES} samples={SAMPLES} features={FEATURES} selected={null} onSelect={() => undefined} decode={() => Promise.reject(new Error('x'))} />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
