import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fitNaiveBayes } from '@/core/text/naive-bayes';
import i18n from '@/i18n';
import { useModeStore } from '@/ui/mode-store';
import { NaiveBayesGrowth } from './NaiveBayesGrowth';

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  useModeStore.setState({ mode: 'explore' });
});

// bộ từ: [ngon, chán, quán, tệ]
const trainRows = [
  [2, 0, 1, 0],
  [1, 0, 1, 0],
  [0, 1, 1, 1],
  [0, 2, 0, 1],
];
const trainYs = [0, 0, 1, 1];
const rows = { trainRows, testRows: [[0, 1, 0, 1], [1, 0, 0, 0]] };
const props = {
  model: fitNaiveBayes(trainRows, trainYs, 2, 1),
  loadRows: () => rows,
  trainYs,
  testYs: [1, 0],
  classNames: ['Khen', 'Chê'],
  terms: ['ngon', 'chán', 'quán', 'tệ'],
  trainLabel: (i: number) => `câu ${i + 1}`,
  testLabel: (i: number) => `thử ${i + 1}`,
};

describe('NaiveBayesGrowth: máy đếm từ', () => {
  test('chặng 1: bảng từ × lớp đầy dần theo số câu đã đọc', () => {
    render(<NaiveBayesGrowth {...props} />);
    const table = screen.getByRole('table', { name: 'Số lần mỗi từ xuất hiện trong mỗi lớp' });
    expect(table).toHaveTextContent('ngon30');
    expect(screen.getByTestId('nb-total-0')).toHaveTextContent('5');
    expect(screen.getByTestId('nb-total-1')).toHaveTextContent('6');
    fireEvent.change(screen.getByLabelText(/Đã đọc/), { target: { value: '1' } });
    expect(table).toHaveTextContent('ngon20');
    expect(screen.getByTestId('nb-total-1')).toHaveTextContent('0');
    expect(screen.getByTestId('nb-count-sentence')).toHaveTextContent('Câu vừa đọc: câu 1 (Khen)');
  });

  test('nút Phát đọc lại từ đầu, từng câu một', () => {
    vi.useFakeTimers();
    try {
      render(<NaiveBayesGrowth {...props} />);
      fireEvent.click(screen.getByRole('button', { name: /Phát/ }));
      act(() => vi.advanceTimersByTime(400));
      expect(screen.getByLabelText(/Đã đọc 1 trên 4/)).toBeInTheDocument();
      for (let i = 0; i < 3; i++) act(() => vi.advanceTimersByTime(350));
      expect(screen.getByLabelText(/Đã đọc 4 trên 4/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Phát/ })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test('chặng 2: (đếm + α) ÷ (tổng + α × số từ)', async () => {
    render(<NaiveBayesGrowth {...props} />);
    await userEvent.click(screen.getByRole('button', { name: /Làm trơn/ }));
    // từ hay gặp nhất: "ngon" (3 lần); Khen: (3 + 1) ÷ (5 + 4) = 0,4444
    expect(screen.getByTestId('nb-smooth-0')).toHaveTextContent('Khen: (3 + 1) ÷ (5 + 1 × 4) = 0,4444');
    expect(screen.getByTestId('nb-smooth-1')).toHaveTextContent('Chê: (0 + 1) ÷ (6 + 1 × 4) = 0,1');
  });

  test('chặng 3: cộng log xác suất của câu, lớp có tổng lớn nhất thắng', async () => {
    render(<NaiveBayesGrowth {...props} />);
    await userEvent.click(screen.getByRole('button', { name: /Thử một câu/ }));
    expect(screen.getByTestId('nb-result')).toHaveTextContent('Lớp có tổng lớn nhất: Chê. Lớp thật: Chê.');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Câu Kiểm tra đem đi thử' }), '1');
    expect(screen.getByTestId('nb-result')).toHaveTextContent('Lớp có tổng lớn nhất: Khen. Lớp thật: Khen.');
    // log(1/2) + log(4/9) = -1,504
    expect(screen.getByTestId('nb-score-total-0')).toHaveTextContent('-1,504');
  });
});
