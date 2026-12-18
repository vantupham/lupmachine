import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { AgentPanel } from './AgentPanel';
import type { RunnerOutput } from './runner-output';

const CLASSES = ['Giấy', 'Nhựa'];

function out(paper: number): RunnerOutput {
  const label = paper >= 0.5 ? 'Giấy' : 'Nhựa';
  return { kind: 'class', label, slug: label, scores: [{ label: 'Giấy', probability: paper }, { label: 'Nhựa', probability: 1 - paper }] };
}

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

describe('Tác nhân AI', () => {
  test('chưa có đầu vào: chờ, nhật ký trống', () => {
    render(<AgentPanel classes={CLASSES} output={null} />);
    expect(screen.getByTestId('agent-sense')).toHaveTextContent('Chờ đầu vào');
    expect(screen.getByText('Nhật ký trống. Tác nhân chỉ ghi khi tình huống đổi.')).toBeInTheDocument();
  });

  test('đặt luật cho lớp: đủ chắc thì làm, chưa đủ chắc thì hỏi người', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AgentPanel classes={CLASSES} output={out(0.9)} />);
    expect(screen.getByTestId('agent-act')).toHaveTextContent('Không làm gì');
    await user.type(screen.getByLabelText('Khi thấy Giấy thì'), 'Mở thùng giấy');
    expect(screen.getByTestId('agent-model')).toHaveTextContent('Đoán Giấy (90%)');
    expect(screen.getByTestId('agent-decide')).toHaveTextContent('Đủ chắc, làm theo luật của lớp Giấy.');
    expect(screen.getByTestId('agent-act')).toHaveTextContent('Mở thùng giấy');

    rerender(<AgentPanel classes={CLASSES} output={out(0.6)} />);
    expect(screen.getByTestId('agent-decide')).toHaveTextContent('Chưa đủ chắc, giao cho người.');
    expect(screen.getByTestId('agent-act')).toHaveTextContent('Hỏi người kiểm tra');
  });

  test('nhật ký chỉ ghi khi tình huống đổi', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AgentPanel classes={CLASSES} output={null} />);
    await user.type(screen.getByLabelText('Khi thấy Nhựa thì'), 'Mở thùng nhựa');
    rerender(<AgentPanel classes={CLASSES} output={out(0.1)} />);
    rerender(<AgentPanel classes={CLASSES} output={out(0.05)} />);
    rerender(<AgentPanel classes={CLASSES} output={out(0.6)} />);
    const log = screen.getByTestId('agent-log');
    expect(within(log).getAllByRole('listitem')).toHaveLength(2);
    expect(within(log).getAllByRole('listitem')[0]).toHaveTextContent('Hỏi người kiểm tra');
    expect(within(log).getAllByRole('listitem')[1]).toHaveTextContent('Mở thùng nhựa');
    await user.click(screen.getByRole('button', { name: 'Xóa nhật ký' }));
    expect(screen.queryByTestId('agent-log')).not.toBeInTheDocument();
  });

  test('gõ hành động từng chữ không làm đầy nhật ký', async () => {
    const user = userEvent.setup();
    render(<AgentPanel classes={CLASSES} output={out(0.9)} />);
    await user.type(screen.getByLabelText('Khi thấy Giấy thì'), 'Mở thùng');
    expect(within(screen.getByTestId('agent-log')).getAllByRole('listitem')).toHaveLength(1);
  });

  test('có gợi ý hành động sẵn để chọn', () => {
    render(<AgentPanel classes={CLASSES} output={null} />);
    expect(document.querySelectorAll('datalist option')).toHaveLength(6);
  });
});
