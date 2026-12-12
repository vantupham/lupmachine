import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { useModeStore } from '@/ui/mode-store';
import { KnnGrowth } from './KnnGrowth';

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  useModeStore.setState({ mode: 'explore' });
});

const trainXs = [[0, 0], [1, 0], [5, 5], [6, 5], [0, 1]];
const trainYs = [0, 0, 1, 1, 0];
const testXs = [[3, 4], [0.5, 0.5]];
const testYs = [1, 0];
const common = {
  trainXs,
  trainYs,
  testXs,
  testYs,
  featureNames: ['dài', 'rộng'],
  trainLabel: (i: number) => `Dòng ${i + 1}`,
  testLabel: (i: number) => `Thử ${i + 1}`,
};

describe('KnnGrowth: máy chỉ ghi nhớ, đo khoảng cách, bỏ phiếu', () => {
  test('chặng 1: kho có mọi mẫu Huấn luyện và số mẫu mỗi lớp', () => {
    render(<KnnGrowth {...common} k={3} classNames={['Nhỏ', 'To']} />);
    const store = screen.getByTestId('knn-store');
    expect(store).toHaveTextContent('cất 5 mẫu Huấn luyện vào kho');
    expect(store).toHaveTextContent('Nhỏ: 3 mẫu');
    expect(store).toHaveTextContent('To: 2 mẫu');
    expect(store).toHaveTextContent('Và 1 mẫu nữa trong kho.');
  });

  test('chặng 2: từng ô (a−b)² tới mẫu gần nhất, cộng lại rồi lấy căn', async () => {
    render(<KnnGrowth {...common} k={3} classNames={['Nhỏ', 'To']} />);
    await userEvent.click(screen.getByRole('button', { name: /Đo khoảng cách/ }));
    const distance = screen.getByTestId('knn-distance');
    // (3,4) gần (5,5) nhất: (3−5)² = 4, (4−5)² = 1
    expect(distance).toHaveTextContent('Mẫu gần nhất: Dòng 3 (To)');
    expect(screen.getByTestId('knn-sum')).toHaveTextContent('Tổng mọi (a−b)² = 5');
    expect(screen.getByTestId('knn-root')).toHaveTextContent('Khoảng cách = √5 = 2,236');
  });

  test('chặng 3: k láng giềng bỏ phiếu, đổi mẫu Kiểm tra thì kết quả đổi', async () => {
    render(<KnnGrowth {...common} k={3} classNames={['Nhỏ', 'To']} />);
    await userEvent.click(screen.getByRole('button', { name: /Bỏ phiếu/ }));
    expect(screen.getAllByTestId('knn-neighbor')).toHaveLength(3);
    expect(screen.getByTestId('knn-prediction')).toHaveTextContent('Dự đoán: To. Lớp thật: To.');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mẫu Kiểm tra đem đi hỏi' }), '1');
    expect(screen.getByTestId('knn-vote')).toHaveTextContent('Nhỏ: 3 phiếu');
    expect(screen.getByTestId('knn-prediction')).toHaveTextContent('Dự đoán: Nhỏ. Lớp thật: Nhỏ.');
  });

  test('hồi quy: lấy trung bình giá trị của k mẫu gần nhất', async () => {
    render(<KnnGrowth {...common} trainYs={[10, 20, 30, 40, 50]} testYs={[35, 12]} k={2} target="Giá" />);
    expect(screen.getByTestId('knn-store')).toHaveTextContent('Dòng 1: Giá 10');
    await userEvent.click(screen.getByRole('button', { name: /Lấy trung bình/ }));
    expect(screen.getByTestId('knn-prediction')).toHaveTextContent('Trung bình 2 giá trị = 35. Giá trị thật: 35.');
  });

  test('vector dài: chỉ hiện các ô chênh nhiều nhất và cộng phần còn lại', async () => {
    const long = (v: number) => Array.from({ length: 20 }, (_, j) => (j === 0 ? v : 0));
    render(
      <KnnGrowth
        {...common}
        trainXs={[long(0), long(10)]}
        trainYs={[0, 1]}
        testXs={[Array.from({ length: 20 }, () => 1)]}
        testYs={[0]}
        k={1}
        classNames={['A', 'B']}
        featureNames={Array.from({ length: 20 }, (_, j) => `ô${j}`)}
      />,
    );
    expect(screen.getByTestId('knn-store')).toHaveTextContent('Mỗi mẫu có 20 ô, đây là 12 ô đầu.');
    await userEvent.click(screen.getByRole('button', { name: /Đo khoảng cách/ }));
    expect(screen.getByTestId('knn-distance')).toHaveTextContent('12 ô chênh nhiều nhất trong 20 ô.');
    // tới long(0): 20 ô đều chênh 1, tổng 20; 12 ô hiện, 8 ô còn lại
    expect(screen.getByTestId('knn-sum')).toHaveTextContent('Tổng các ô trên + các ô khác (8) = 20');
  });
});
