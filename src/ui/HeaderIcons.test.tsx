import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { createTestRepository, renderApp } from '../../tests/setup/render';

describe('Thanh đầu trang dùng icon', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    window.localStorage.clear();
  });

  afterEach(async () => {
    await i18n.changeLanguage('vi');
  });

  test('thanh đầu trang dính khi cuộn', () => {
    renderApp('/', createTestRepository().repository);
    expect(screen.getByRole('banner')).toHaveClass('sticky', 'top-0');
  });

  test('nút Trình chiếu chỉ có icon, vẫn có tên đọc được và chú thích khi rê chuột', () => {
    renderApp('/', createTestRepository().repository);
    const button = within(screen.getByRole('banner')).getByRole('button', { name: 'Trình chiếu' });
    expect(button).toHaveTextContent('');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button).toHaveAttribute('title', expect.stringContaining('Trình chiếu'));
  });

  test('công tắc Khám phá / Chuyên sâu là icon, tên chế độ chỉ dành cho trình đọc màn hình', async () => {
    renderApp('/dao-duc', createTestRepository().repository);
    for (const name of ['Khám phá', 'Chuyên sâu']) {
      const radio = await screen.findByRole('radio', { name });
      const label = radio.closest('label')!;
      expect(label.querySelector('svg')).not.toBeNull();
      expect(within(label).getByText(name)).toHaveClass('sr-only');
    }
  });

  test('nút ngôn ngữ: icon kèm mã ngôn ngữ đích, bấm để đổi qua lại', async () => {
    const user = userEvent.setup();
    renderApp('/', createTestRepository().repository);
    const banner = screen.getByRole('banner');

    const toEnglish = within(banner).getByRole('button', { name: 'English' });
    expect(toEnglish).toHaveTextContent('EN');
    expect(toEnglish).toHaveAttribute('lang', 'en');
    await user.click(toEnglish);

    const toVietnamese = within(banner).getByRole('button', { name: 'Tiếng Việt' });
    expect(toVietnamese).toHaveTextContent('VI');
    expect(toVietnamese).toHaveAttribute('lang', 'vi');
    await user.click(toVietnamese);
    expect(i18n.language).toBe('vi');
    expect(window.localStorage.getItem('lup.language')).toBe('vi');
  });
});
