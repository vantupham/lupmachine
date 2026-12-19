import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { ModeSwitch } from '@/ui/ModeSwitch';
import { useModeStore } from '@/ui/mode-store';
import { ProbaBars } from './ProbaBars';
import { QuickLayout } from './QuickLayout';
import { accuracyScore, r2Score, youngLevelOf } from './score-text';

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  act(() => useModeStore.getState().setLevel('explore'));
});

afterAll(() => {
  act(() => useModeStore.getState().setLevel('explore'));
});

describe('Lớp nhỏ', () => {
  test('công tắc có 3 mức; Lớp nhỏ dùng nội dung Khám phá và được nhớ lại', async () => {
    const user = userEvent.setup();
    render(<ModeSwitch />);
    await user.click(screen.getByLabelText('Lớp nhỏ'));
    expect(useModeStore.getState()).toMatchObject({ mode: 'explore', isYoung: true });
    expect(window.localStorage.getItem('lup.mode')).toBe('young');
    expect(screen.getByLabelText('Lớp nhỏ')).toBeChecked();

    await user.click(screen.getByLabelText('Chuyên sâu'));
    expect(useModeStore.getState()).toMatchObject({ mode: 'expert', isYoung: false });
  });

  test('điểm nói bằng lời, không có phần trăm', () => {
    const t = i18n.getFixedT('vi');
    expect(youngLevelOf(0.95)).toBe('all');
    expect(youngLevelOf(0.7)).toBe('most');
    expect(youngLevelOf(0.5)).toBe('half');
    expect(youngLevelOf(0.1)).toBe('few');
    expect(accuracyScore(t, 0.75, 1, true)?.result).toBe('Xong. Máy đoán đúng phần lớn mẫu.');
    expect(accuracyScore(t, 0.75, 1, false)?.result).toMatch(/75%/);
    expect(r2Score(t, 'vi', -0.3, null, true)?.result).toBe('Xong. Máy đoán còn lệch nhiều.');
  });

  test('kết quả máy đoán: lời thay cho phần trăm (phần trăm chỉ còn cho trình đọc màn hình)', () => {
    act(() => useModeStore.getState().setLevel('young'));
    const { rerender } = render(<ProbaBars classNames={['mèo', 'chó']} probabilities={[0.9, 0.1]} />);
    expect(screen.getByTestId('young-verdict')).toHaveTextContent('Máy khá chắc đây là mèo.');
    expect(screen.getByText('90%')).toHaveClass('sr-only');

    rerender(<ProbaBars classNames={['mèo', 'chó']} probabilities={[0.6, 0.4]} />);
    expect(screen.getByTestId('young-verdict')).toHaveTextContent('Máy đoán là mèo, nhưng chưa chắc lắm.');
    rerender(<ProbaBars classNames={['mèo', 'chó', 'gà']} probabilities={[0.4, 0.35, 0.25]} />);
    expect(screen.getByTestId('young-verdict')).toHaveTextContent('Máy chưa chắc.');
  });

  test('Khám phá: không có lời nhận xét, phần trăm vẫn hiện', () => {
    render(<ProbaBars classNames={['mèo', 'chó']} probabilities={[0.9, 0.1]} />);
    expect(screen.queryByTestId('young-verdict')).toBeNull();
    expect(screen.getByText('90%')).not.toHaveClass('sr-only');
  });

  test('khối 3 bước nhắc học cùng người lớn, chỉ ở Lớp nhỏ', () => {
    const layout = (
      <QuickLayout columns={['A', 'B', 'C']} lead="lead">
        {[<p key="a">a</p>, <p key="b">b</p>, <p key="c">c</p>]}
      </QuickLayout>
    );
    const { rerender } = render(layout);
    expect(screen.queryByTestId('adult-note')).toBeNull();
    act(() => useModeStore.getState().setLevel('young'));
    rerender(layout);
    expect(screen.getByTestId('adult-note')).toHaveTextContent('hỏi người lớn');
  });
});
