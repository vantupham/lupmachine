import '@/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AUDIO } from '@/core/audio/features';
import type { AudioClipRecord, ClassRecord } from '@/storage/db';
import { AudioVectorSteps } from './AudioVectorSteps';

const CLASSES: ClassRecord[] = [{ id: 'c1', projectId: 'p', name: 'Vỗ tay', order: 0, createdAt: '' }];
/** Một giây tiếng 1.000 Hz. */
const pcm = Float32Array.from({ length: AUDIO.clipSamples }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * i) / AUDIO.sampleRate)).buffer;
const CLIPS: AudioClipRecord[] = [{ id: 'a', projectId: 'p', classId: 'c1', source: 'upload', pcm, createdAt: '', seq: 0 }];

const next = () => userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));

describe('AudioVectorSteps', () => {
  test('đi hết 5 chặng với số thật của khung đang xem', async () => {
    render(<AudioVectorSteps classes={CLASSES} clips={CLIPS} />);

    // khung mặc định 33 (bắt đầu ở 320 ms): 12 mẫu đầu hiện bằng số
    const samples = within(screen.getByRole('list', { name: 'Các mẫu đầu của khung bắt đầu ở 320 ms' })).getAllByTestId('vector-cell');
    expect(samples).toHaveLength(12);
    expect(samples[0]).toHaveTextContent('mẫu 1');

    await next();
    expect(screen.getByTestId('audio-peak')).toHaveTextContent('Tần số mạnh nhất của khung: 1.000 Hz');

    await next();
    expect(within(screen.getByRole('list', { name: '40 dải mel của khung 33 (dB)' })).getAllByTestId('vector-cell')).toHaveLength(40);

    await next();
    expect(screen.getByTestId('audio-pool-formula')).toHaveTextContent('→ ô 51');

    await next();
    const cells = within(screen.getByRole('list', { name: 'Vector của đoạn âm thanh, 160 ô' })).getAllByTestId('vector-cell');
    expect(cells).toHaveLength(160);
    fireEvent.mouseEnter(cells[50]!);
    expect(screen.getByTestId('audio-cell-source')).toHaveTextContent('Ô 51 =');
    expect(screen.getByTestId('audio-cell-source')).toHaveTextContent('đoạn 2, dải 11');
    expect(screen.getByTestId('grid-highlight')).toBeInTheDocument();
  });

  test('đổi dải ở chặng gộp thì ô đích đổi theo', async () => {
    render(<AudioVectorSteps classes={CLASSES} clips={CLIPS} />);
    for (let i = 0; i < 3; i++) await next();

    fireEvent.change(screen.getByLabelText('Dải mel đang theo dấu'), { target: { value: '0' } });
    expect(screen.getByTestId('audio-pool-formula')).toHaveTextContent('→ ô 41');
  });
});
