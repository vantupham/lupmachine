import { render, screen } from '@testing-library/react';
import i18n from '@/i18n';
import { ConsentNote } from './ConsentNote';

describe('Lời nhắc xin phép khi thu dữ liệu cá nhân', () => {
  test.each([
    ['face', 'Ảnh có khuôn mặt là dữ liệu cá nhân'],
    ['voice', 'Giọng nói cũng là dữ liệu cá nhân'],
    ['body', 'Dáng người có thể cho biết đó là ai'],
  ] as const)('%s', async (kind, text) => {
    await i18n.changeLanguage('vi');
    render(<ConsentNote kind={kind} />);
    expect(screen.getByTestId('consent-note')).toHaveTextContent(text);
    expect(screen.getByTestId('consent-note')).toHaveTextContent('xin phép');
  });
});
