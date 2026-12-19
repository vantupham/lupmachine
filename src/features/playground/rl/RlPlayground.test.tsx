import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { RlPlayground } from './RlPlayground';

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

describe('Học tăng cường: robot trong mê cung', () => {
  test('lúc đầu chưa chơi lượt nào, chưa có mũi tên, đi theo mũi tên chưa tới đích', () => {
    render(<RlPlayground />);
    expect(screen.getByRole('img', { name: /Mê cung/ })).toBeInTheDocument();
    expect(screen.getByTestId('rl-status')).toHaveTextContent('Robot chưa chơi lượt nào.');
    expect(screen.getByTestId('rl-greedy')).toHaveTextContent('chưa tới được đích');
    expect(screen.queryAllByTestId('rl-arrow')).toHaveLength(0);
  });

  test('chạy nhiều lượt: robot học được đường tới đích; học lại từ đầu thì quên hết', async () => {
    const user = userEvent.setup();
    render(<RlPlayground />);
    await user.click(screen.getByRole('button', { name: 'Chạy 50 lượt' }));
    await user.click(screen.getByRole('button', { name: 'Chạy 50 lượt' }));
    expect(screen.getByText('Số lượt đã chơi').nextElementSibling).toHaveTextContent('100');
    expect(screen.getByTestId('rl-greedy')).toHaveTextContent(/tới đích sau \d+ bước/);
    expect(screen.getAllByTestId('rl-arrow').length).toBeGreaterThan(0);
    expect(screen.getByText('Tổng thưởng mỗi lượt')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Học lại từ đầu' }));
    expect(screen.getByTestId('rl-status')).toHaveTextContent('Robot chưa chơi lượt nào.');
    expect(screen.queryAllByTestId('rl-arrow')).toHaveLength(0);
  });

  test('chạy 1 lượt: báo kết quả lượt đó và khóa nút trong lúc robot đang đi', async () => {
    const user = userEvent.setup();
    render(<RlPlayground />);
    await user.click(screen.getByRole('button', { name: 'Chạy 1 lượt' }));
    expect(screen.getByTestId('rl-status')).toHaveTextContent(/Lượt gần nhất: /);
    expect(screen.getByTestId('rl-robot')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chạy 1 lượt' })).toBeDisabled();
  });
});
