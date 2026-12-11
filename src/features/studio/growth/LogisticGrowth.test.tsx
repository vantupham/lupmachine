import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { useModeStore } from '@/ui/mode-store';
import { LinearGrowth } from './LinearGrowth';
import { LogisticGrowth } from './LogisticGrowth';
import { WordWeights } from './WordWeights';

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  // Chuyên sâu: khung thu gọn, bấm tiêu đề mới mở
  useModeStore.setState({ mode: 'expert' });
});

const xs = [[0, 1], [0.2, 0.8], [1, 0], [0.9, 0.1]];
const ys = [0, 0, 1, 1];

describe('LogisticGrowth: hình dạng tự nhiên của hàng trọng số', () => {
  test('2 lớp: một hàng nghiêng về lớp thứ 2, renderRow nhận đúng lớp và tiêu đề', async () => {
    const calls: [number, string][] = [];
    render(
      <LogisticGrowth
        xs={xs}
        ys={ys}
        numClasses={2}
        c={1}
        classNames={['Chê', 'Khen']}
        featureNames={['a', 'b']}
        renderRow={(row, cls, title) => {
          calls.push([cls, title]);
          return <span>{`hình ${row.length}`}</span>;
        }}
      />,
    );
    await userEvent.click(screen.getByText(/Xem máy học qua từng vòng lặp/));
    expect(screen.getByTestId('logistic-shape-0')).toHaveTextContent('hình 2');
    expect(screen.queryByTestId('logistic-shape-1')).toBeNull();
    expect(calls.at(-1)?.[0]).toBe(1);
    expect(calls.at(-1)?.[1]).toContain('Khen');
  });

  test('không có renderRow thì chỉ có thanh trọng số', async () => {
    render(<LogisticGrowth xs={xs} ys={ys} numClasses={2} c={1} classNames={['Chê', 'Khen']} featureNames={['a', 'b']} />);
    await userEvent.click(screen.getByText(/Xem máy học qua từng vòng lặp/));
    expect(screen.queryByTestId('logistic-shape-0')).toBeNull();
  });
});

describe('LogisticGrowth: theo một mẫu qua các vòng lặp', () => {
  test('Khám phá: mở sẵn; vòng 0 điểm bằng 0 nên đoán 50 / 50; vòng cuối mẫu nghiêng về lớp đúng', () => {
    useModeStore.setState({ mode: 'explore' });
    render(<LogisticGrowth xs={xs} ys={ys} numClasses={2} c={1} classNames={['Chê', 'Khen']} featureNames={['a', 'b']} sampleLabel={(i) => `Câu ${i + 1}`} />);
    const follow = screen.getByTestId('sample-follow');
    expect(within(follow).getByRole('combobox')).toHaveTextContent('Câu 1 (Chê)');
    expect(within(follow).getAllByTestId('vector-cell')).toHaveLength(2);
    expect(within(follow).getByText('Đủ 2 tích, mỗi ô một đặc trưng.')).toBeInTheDocument();
    expect(within(follow).getByTestId('sample-follow-score')).toHaveTextContent(/điểm nghiêng về Chê: [\d,]+$/);
    expect(within(follow).getByTestId('sample-follow-score')).not.toHaveTextContent('-');

    fireEvent.change(screen.getByRole('slider'), { target: { value: '0' } });
    expect(within(follow).getByTestId('sample-follow-score')).toHaveTextContent('Vòng 0: độ lệch (0) + tổng mọi tích = điểm nghiêng về Chê: 0');
    expect(within(follow).getByTestId('sample-follow-proba')).toHaveTextContent('0,500');
  });

  test('đổi mẫu theo dõi thì lớp đúng đổi theo', async () => {
    useModeStore.setState({ mode: 'explore' });
    render(<LogisticGrowth xs={xs} ys={ys} numClasses={2} c={1} classNames={['Chê', 'Khen']} featureNames={['a', 'b']} />);
    const follow = screen.getByTestId('sample-follow');
    await userEvent.selectOptions(within(follow).getByRole('combobox'), '2');
    expect(within(follow).getByTestId('sample-follow-score')).toHaveTextContent('điểm nghiêng về Khen');
    expect(within(follow).getByRole('combobox')).toHaveTextContent('Mẫu 3 (Khen)');
  });
});

describe('LinearGrowth: một dòng đi qua hồi quy tuyến tính', () => {
  test('ŷ = độ lệch + tổng các tích, so với giá trị thật', async () => {
    useModeStore.setState({ mode: 'explore' });
    render(<LinearGrowth model={{ weights: [2, -1], intercept: 1 }} xs={[[3, 4], [1, 1]]} ys={[5, 2]} featureNames={['dài', 'rộng']} target="Giá" sampleLabel={(i) => `Dòng ${i + 2}`} />);
    expect(screen.getByTestId('linear-prediction')).toHaveTextContent('độ lệch (1) + tổng mọi tích = Giá dự đoán: 3');
    expect(screen.getByTestId('linear-error')).toHaveTextContent('Giá trị thật 5, sai số -2, bình phương sai số 4');
    expect(screen.getAllByTestId('vector-cell').map((c) => c.textContent)).toEqual(['dài6w·x', 'rộng-4w·x']);
    await userEvent.selectOptions(screen.getByRole('combobox'), '1');
    expect(screen.getByTestId('linear-prediction')).toHaveTextContent('Giá dự đoán: 2');
  });
});

describe('WordWeights', () => {
  test('từ dương kéo về, từ âm đẩy ra; lớn nhất trước, chữ to hơn', () => {
    render(<WordWeights weights={[0.5, -1, 2, 0, -0.2]} terms={['ngon', 'chán', 'tuyệt', 'và', 'chậm']} label="Nghiêng về Khen" />);
    const box = screen.getByTestId('word-weights');
    const lists = within(box).getAllByRole('list');
    expect(within(lists[0]!).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['tuyệt', 'ngon']);
    expect(within(lists[1]!).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['chán', 'chậm']);
    const size = (text: string) => parseFloat(within(box).getByText(text).style.fontSize);
    expect(size('tuyệt')).toBeGreaterThan(size('ngon'));
    expect(box).not.toHaveTextContent('và');
  });
});
