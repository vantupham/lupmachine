import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { RealOrAiRoom } from './RealOrAiRoom';

const manifest = JSON.parse(readFileSync(join(process.cwd(), 'public', 'datasets', 'real-or-ai', 'manifest.json'), 'utf8')) as {
  images: { kind: 'real' | 'ai' }[];
};

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

afterEach(() => vi.unstubAllGlobals());

describe('Thật hay AI tạo?', () => {
  test('đoán từng ảnh: báo đúng sai, nêu dấu hiệu và nguồn; đoán hết thì có điểm và đoán lại', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(manifest))));
    const user = userEvent.setup();
    render(<RealOrAiRoom />);

    const first = await screen.findByTestId('real-or-ai-1');
    const firstKind = manifest.images[0]!.kind;
    await user.click(within(first).getByRole('button', { name: firstKind === 'ai' ? 'AI tạo' : 'Ảnh thật' }));
    expect(within(first).getByRole('status')).toHaveTextContent('Đúng rồi');
    expect(within(first).getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\//));
    // Chỉ nút không chọn bị khóa
    expect(within(first).getByRole('button', { name: firstKind === 'ai' ? 'Ảnh thật' : 'AI tạo' })).toBeDisabled();
    expect(screen.getByTestId('real-or-ai-score')).toHaveTextContent('Em đoán đúng 1/1 ảnh đã đoán.');

    // Đoán "Ảnh thật" cho mọi ảnh còn lại: đúng với ảnh thật, sai với ảnh AI
    for (let n = 2; n <= manifest.images.length; n++) {
      await user.click(within(screen.getByTestId(`real-or-ai-${n}`)).getByRole('button', { name: 'Ảnh thật' }));
    }
    const realRest = manifest.images.slice(1).filter((im) => im.kind === 'real').length;
    expect(screen.getByTestId('real-or-ai-score')).toHaveTextContent(`Em đoán đúng ${1 + realRest}/${manifest.images.length} ảnh.`);
    expect(screen.getAllByText(/Chưa đúng: đây là ảnh do AI tạo/).length).toBeGreaterThan(0);
    // Ảnh AI ghi nguồn là dự án, không phải Commons
    const aiIndex = manifest.images.findIndex((im) => im.kind === 'ai');
    expect(within(screen.getByTestId(`real-or-ai-${aiIndex + 1}`)).getByRole('link', { name: 'LUP Machine' })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/github\.com\//));

    await user.click(screen.getByRole('button', { name: 'Đoán lại' }));
    expect(screen.queryByTestId('real-or-ai-score')).toBeNull();
  });

  test('không tải được bộ ảnh: báo lỗi', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('x', { status: 404 })));
    render(<RealOrAiRoom />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được bộ ảnh (HTTP 404)');
  });
});
