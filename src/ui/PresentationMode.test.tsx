import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { createTestRepository, renderApp } from '../../tests/setup/render';
import { PRESENTATION_SCALES, usePresentationStore } from './presentation-store';
import { AUTO_COLLAPSE_MS } from './use-auto-collapse';

const root = document.documentElement;

describe('Chế độ trình chiếu', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    act(() => usePresentationStore.setState({ isOn: false, isLaserOn: false, scaleIndex: 1 }));
    window.localStorage.clear();
  });

  afterEach(() => {
    act(() => usePresentationStore.getState().exit());
  });

  test('bật: chữ to 125%, ẩn thanh điều hướng, hiện thanh điều khiển; Esc thoát và trả lại như cũ', async () => {
    const user = userEvent.setup();
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));

    expect(root.dataset.presentation).toBe('on');
    expect(root.style.fontSize).toBe('125%');
    expect(screen.getByRole('group', { name: 'Điều khiển trình chiếu' })).toBeInTheDocument();
    expect(screen.getByTestId('presentation-scale')).toHaveTextContent('125%');
    // thanh điều hướng bị ẩn nên con trỏ bàn phím được đưa tới nút Thoát
    expect(screen.getByRole('button', { name: 'Thoát (Esc)' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(root.dataset.presentation).toBeUndefined();
    expect(root.style.fontSize).toBe('');
    expect(screen.queryByRole('group', { name: 'Điều khiển trình chiếu' })).toBeNull();
  });

  test('phím + / − đổi cỡ chữ trong giới hạn và được nhớ cho lần sau', async () => {
    const user = userEvent.setup();
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));
    await user.keyboard('+++');
    expect(root.style.fontSize).toBe(`${PRESENTATION_SCALES.at(-1)! * 100}%`);
    expect(window.localStorage.getItem('lup.presentationScale')).toBe(String(PRESENTATION_SCALES.length - 1));
    await user.click(screen.getByRole('button', { name: 'Chữ nhỏ hơn (phím −)' }));
    await user.keyboard('----');
    expect(root.style.fontSize).toBe(`${PRESENTATION_SCALES[0] * 100}%`);
  });

  test('phím L bật con trỏ laser, chấm đỏ đi theo chuột, ẩn con trỏ chuột', async () => {
    const user = userEvent.setup();
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));
    await user.keyboard('l');
    expect(screen.getByRole('button', { name: 'Laser (L)' })).toHaveAttribute('aria-pressed', 'true');
    // con trỏ chuột chỉ bị ẩn khi chấm laser đã xuất hiện
    expect(root.dataset.laser).toBeUndefined();
    fireEvent.pointerMove(window, { clientX: 120, clientY: 80 });
    expect(root.dataset.laser).toBe('on');
    expect(screen.getByTestId('laser-pointer').style.transform).toBe('translate(120px, 80px)');
    // trên thanh điều khiển thì ẩn chấm laser, dùng con trỏ chuột thường để bấm nút
    fireEvent.pointerMove(screen.getByRole('button', { name: 'Laser (L)' }), { clientX: 900, clientY: 20 });
    expect(screen.getByTestId('laser-pointer').style.opacity).toBe('0');
    fireEvent.pointerMove(window, { clientX: 300, clientY: 300 });
    expect(screen.getByTestId('laser-pointer').style.opacity).toBe('1');
    await user.keyboard('L');
    expect(screen.queryByTestId('laser-pointer')).toBeNull();
    expect(root.dataset.laser).toBeUndefined();
  });

  test('đang gõ chữ trong ô nhập thì phím tắt không chạy', async () => {
    const user = userEvent.setup();
    const r = createTestRepository();
    renderApp('/studio', r.repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));
    await user.type(screen.getByLabelText('Tên dự án'), 'Lớp 7+L');
    expect(screen.getByLabelText('Tên dự án')).toHaveValue('Lớp 7+L');
    expect(root.style.fontSize).toBe('125%');
    expect(screen.queryByTestId('laser-pointer')).toBeNull();
  });

  test('ngoài chế độ trình chiếu, phím tắt không làm gì; laser chỉ bật được khi đang trình chiếu', async () => {
    const user = userEvent.setup();
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.keyboard('l+');
    expect(root.dataset.presentation).toBeUndefined();
    act(() => usePresentationStore.getState().toggleLaser());
    expect(usePresentationStore.getState().isLaserOn).toBe(false);
  });

  test('giữ phím (lặp) hoặc bộ gõ đang ghép chữ thì không chạy phím tắt', async () => {
    const user = userEvent.setup();
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));
    fireEvent.keyDown(window, { key: '+', repeat: true });
    fireEvent.keyDown(window, { key: 'l', isComposing: true });
    expect(root.style.fontSize).toBe('125%');
    expect(screen.queryByTestId('laser-pointer')).toBeNull();
  });

  test('toàn màn hình: phím F gọi trình duyệt; trình duyệt chặn thì vẫn trình chiếu bình thường', async () => {
    const user = userEvent.setup();
    const request = vi.fn().mockRejectedValue(new Error('chặn'));
    Object.defineProperty(root, 'requestFullscreen', { configurable: true, value: request });
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));
    await user.keyboard('f');
    expect(request).toHaveBeenCalled();
    expect(root.dataset.presentation).toBe('on');
  });
});

describe('Thanh điều khiển trình chiếu tự thu gọn', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    act(() => usePresentationStore.setState({ isOn: false, isLaserOn: false, scaleIndex: 1 }));
    window.localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    act(() => usePresentationStore.getState().exit());
    vi.useRealTimers();
  });

  const bar = () => screen.getByRole('group', { name: 'Điều khiển trình chiếu' });
  const controls = () => screen.getByTestId('presentation-controls');
  const idle = () => act(() => vi.advanceTimersByTime(AUTO_COLLAPSE_MS + 50));

  async function start() {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp('/bai-hoc', createTestRepository().repository);
    await user.click(screen.getByRole('button', { name: 'Trình chiếu' }));
    return user;
  }

  test('mở khi vừa bật, để yên thì thu lại còn nút tròn; các nút ẩn không bấm được bằng Tab', async () => {
    await start();
    expect(bar()).toHaveAttribute('data-expanded', 'true');
    expect(controls()).not.toHaveAttribute('inert');
    idle();
    expect(bar()).toHaveAttribute('data-expanded', 'false');
    expect(controls()).toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'Mở thanh điều khiển trình chiếu' })).toHaveAttribute('aria-expanded', 'false');
  });

  test('rê chuột vào thì mở và giữ mở; rời chuột thì thu lại sau một lúc', async () => {
    await start();
    idle();
    fireEvent.pointerEnter(bar());
    expect(bar()).toHaveAttribute('data-expanded', 'true');
    idle();
    expect(bar()).toHaveAttribute('data-expanded', 'true');
    fireEvent.pointerLeave(bar());
    idle();
    expect(bar()).toHaveAttribute('data-expanded', 'false');
  });

  test('dùng phím tắt thì thanh mở lại để thấy cỡ chữ mới', async () => {
    const user = await start();
    idle();
    await user.keyboard('+');
    expect(bar()).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByTestId('presentation-scale')).toHaveTextContent('150%');
  });

  test('bấm nút tròn để mở / thu gọn; laser đang bật thì nút tròn có chấm đỏ', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'Thu gọn thanh điều khiển' }));
    expect(bar()).toHaveAttribute('data-expanded', 'false');
    act(() => usePresentationStore.getState().toggleLaser());
    expect(screen.getByTestId('laser-on-dot')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mở thanh điều khiển trình chiếu' }));
    expect(bar()).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Laser (L)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('laser-on-dot')).toBeNull();
  });

  test('đang dùng Tab trong thanh thì không tự thu gọn', async () => {
    const user = await start();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Toàn màn hình (F)' })).toHaveFocus();
    expect(bar()).toHaveAttribute('data-expanded', 'true');
    idle();
    expect(bar()).toHaveAttribute('data-expanded', 'true');
  });

  test('nút toàn màn hình hiện đúng trạng thái khi trình duyệt vào / ra toàn màn hình', async () => {
    await start();
    const fullscreen = screen.getByRole('button', { name: 'Toàn màn hình (F)' });
    expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: root });
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  });
});
