import '@/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useModeStore } from '@/ui/mode-store';
import { VectorCells } from './VectorCells';
import { VectorStepper } from './VectorStepper';
import { VectorWalkthrough } from './VectorWalkthrough';

const STAGES = [
  { key: 'a', title: 'Một', body: <p>Nội dung một</p> },
  { key: 'b', title: 'Hai', body: <p>Nội dung hai</p> },
  { key: 'c', title: 'Ba', body: <p>Nội dung ba</p> },
];

describe('VectorStepper', () => {
  test('Trước / Tiếp đi qua các chặng và tắt ở hai đầu', async () => {
    render(<VectorStepper label="Thử" stages={STAGES} />);

    expect(screen.getByText('Nội dung một')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Trước/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));
    await userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));

    expect(screen.getByText('Nội dung ba')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chặng 3/3: Ba' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tiếp/ })).toBeDisabled();
  });

  test('bấm chấm tiến độ để nhảy tới chặng, phím mũi tên để lùi', async () => {
    render(<VectorStepper label="Thử" stages={STAGES} />);

    await userEvent.click(screen.getByRole('button', { name: '2. Hai' }));
    expect(screen.getByRole('button', { name: '2. Hai' })).toHaveAttribute('aria-current', 'step');
    fireEvent.keyDown(screen.getByText('Nội dung hai'), { key: 'ArrowLeft' });

    expect(screen.getByText('Nội dung một')).toBeInTheDocument();
  });
});

describe('VectorCells', () => {
  test('đánh số ô từ firstIndex, báo ô đang trỏ và cho các ô bay khi bật fly', () => {
    const onActive = vi.fn();
    render(<VectorCells label="Hàng" firstIndex={2} fly cells={[{ value: 1, label: 'x' }, { value: -0.5 }]} activeIndex={3} onActive={onActive} />);

    const cells = within(screen.getByRole('list', { name: 'Hàng' })).getAllByTestId('vector-cell');
    expect(cells[0]).toHaveTextContent('ô 3');
    expect(cells[1]).toHaveAttribute('data-active', 'true');
    expect(cells[1]).toHaveClass('vector-fly');
    expect(cells[1]!.style.animationDelay).not.toBe('');
    fireEvent.mouseEnter(cells[0]!);
    expect(onActive).toHaveBeenCalledWith(2);
  });
});

describe('VectorCells tô màu và định dạng', () => {
  const strength = (el: HTMLElement) => Number(/(\d+)%/.exec(el.style.background)?.[1]);

  test('range: số lớn nhất (dB ít âm nhất) đậm nhất; signed: số có độ lớn lớn nhất đậm nhất', () => {
    const { unmount } = render(<VectorCells label="dB" scale="range" cells={[{ value: -35 }, { value: -2 }]} />);
    const [loud, quiet] = screen.getAllByTestId('vector-cell').reverse();
    expect(strength(loud!)).toBeGreaterThan(strength(quiet!));
    unmount();

    render(<VectorCells label="z" cells={[{ value: -35 }, { value: -2 }]} />);
    const [big, small] = screen.getAllByTestId('vector-cell');
    expect(strength(big!)).toBeGreaterThan(strength(small!));
  });

  test('số gần 0 làm tròn thành "0", không thành "-0"', () => {
    render(<VectorCells label="Hàng" digits={0} cells={[{ value: -0.3 }]} />);
    expect(screen.getByTestId('vector-cell')).toHaveTextContent(/^ô 10$/);
  });
});

describe('VectorCells gộp số 0', () => {
  test('đoạn 0 dài thành một ô "0 × n", ô khác 0 giữ đúng số thứ tự', () => {
    const values = [0, 0, 0, 0, 2, 0, 0, 5, 0, 0, 0];
    render(<VectorCells label="Câu" collapseZeros cells={values.map((value) => ({ value }))} onActive={() => undefined} />);

    const zeros = screen.getAllByTestId('vector-zeros');
    expect(zeros.map((z) => z.textContent)).toEqual(['ô 1–40 × 4', 'ô 9–110 × 3']);
    expect(screen.getAllByTestId('vector-cell').map((c) => c.textContent)).toEqual(['ô 52', 'ô 60', 'ô 70', 'ô 85']);
  });
});

describe('VectorCells trong bộ chặng: bàn phím', () => {
  function Row() {
    return <VectorCells label="Hàng" cells={[{ value: 1 }, { value: 2 }, { value: 3 }]} onActive={() => undefined} />;
  }

  test('một điểm dừng Tab; mũi tên đi giữa các ô mà không đổi chặng', async () => {
    render(<VectorStepper label="Thử" stages={[{ key: 'a', title: 'Một', body: <Row /> }, { key: 'b', title: 'Hai', body: <p>Nội dung hai</p> }]} />);

    const cells = screen.getAllByTestId('vector-cell');
    expect(cells.filter((c) => c.tabIndex === 0)).toHaveLength(1);
    cells[0]!.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');

    expect(screen.getAllByTestId('vector-cell')[2]).toHaveFocus();
    expect(screen.queryByText('Nội dung hai')).not.toBeInTheDocument();
    await userEvent.keyboard('{Home}');
    expect(screen.getAllByTestId('vector-cell')[0]).toHaveFocus();
  });
});

describe('VectorWalkthrough', () => {
  afterEach(() => useModeStore.setState({ mode: 'explore' }));

  test('Khám phá: mở sẵn; Chuyên sâu: thu gọn, bấm mới mở', async () => {
    useModeStore.setState({ mode: 'expert' });
    render(<VectorWalkthrough lead="Dẫn">nội dung</VectorWalkthrough>);

    expect(screen.queryByText('nội dung')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Xem vector từng bước' }));
    expect(screen.getByText('nội dung')).toBeInTheDocument();
  });

  test('thẻ "Vector là gì?" tính khoảng cách giữa An và Bình', () => {
    render(<VectorWalkthrough lead="Dẫn">nội dung</VectorWalkthrough>);

    expect(screen.getByText('nội dung')).toBeInTheDocument();
    expect(screen.getByTestId('primer-distance')).toHaveTextContent('Khoảng cách giữa hai điểm: 7,1');
    fireEvent.change(screen.getByLabelText('Chiều cao của Bình'), { target: { value: '150' } });
    expect(screen.getByTestId('primer-distance')).toHaveTextContent('Khoảng cách giữa hai điểm: 5');
  });
});
