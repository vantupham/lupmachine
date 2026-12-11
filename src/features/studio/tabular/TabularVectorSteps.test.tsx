import '@/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PreparedData } from '@/core/tabular/prepare';
import { TabularVectorSteps } from './TabularVectorSteps';

const DATA: PreparedData = {
  task: 'classification',
  target: 'Loài',
  encoders: [
    { kind: 'numeric', name: 'Mỏ', mean: 40, std: 5 },
    { kind: 'categorical', name: 'Đảo', categories: ['Biscoe', 'Dream'] },
    { kind: 'numeric', name: 'Cân nặng', mean: 4000, std: 500 },
  ],
  featureNames: ['Mỏ', 'Đảo = Biscoe', 'Đảo = Dream', 'Cân nặng'],
  classNames: ['Adelie', 'Gentoo'],
  train: { raw: [[45, 0, 1, 3500], [35, 1, 0, 4500]], scaled: [[1, 0, 1, -1], [-1, 1, 0, 1]], y: [0, 1], rowNumbers: [1, 3] },
  test: { raw: [[40, 1, 0, 4000]], scaled: [[0, 1, 0, 0]], y: [1], rowNumbers: [2] },
  dropped: 0,
};

const next = () => userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));

describe('TabularVectorSteps', () => {
  test('đi hết 5 chặng với số thật của dòng đang xem', async () => {
    render(<TabularVectorSteps data={DATA} />);

    // chặng 1: dòng gốc và đáp án không nằm trong vector
    expect(screen.getByRole('row', { name: /Đảo Dream/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Loài Adelie/ })).toBeInTheDocument();

    await next();
    expect(screen.getByTestId('z-formula')).toHaveTextContent('z = (45 − 40) ÷ 5 = 1 → ô 1');
    await userEvent.click(screen.getByRole('button', { name: 'Cân nặng' }));
    expect(screen.getByTestId('z-formula')).toHaveTextContent('= -1 → ô 4');

    await next();
    const oneHot = within(screen.getByRole('list', { name: 'Các ô 0/1 của cột Đảo' })).getAllByTestId('vector-cell');
    expect(oneHot.map((c) => c.textContent)).toEqual(['ô 20Biscoe', 'ô 31Dream']);

    await next();
    const cells = within(screen.getByRole('list', { name: 'Vector của dòng 1, 4 ô' })).getAllByTestId('vector-cell');
    expect(cells).toHaveLength(4);
    expect(cells[0]).toHaveClass('vector-fly');
    fireEvent.mouseEnter(cells[2]!);
    expect(screen.getByTestId('cell-source')).toHaveTextContent('Ô 3 = 1, đến từ cột "Đảo".');

    await next();
    expect(screen.getByTestId('point-coords')).toHaveTextContent('(1, -1)');
    expect(screen.getByTestId('point-guide')).toBeInTheDocument();
  });

  test('chọn dòng của tập Kiểm tra thì mọi chặng đổi theo', async () => {
    render(<TabularVectorSteps data={DATA} />);

    await userEvent.selectOptions(screen.getByLabelText('Dòng đang xem'), 'Dòng 2 (Kiểm tra)');
    expect(screen.getByRole('row', { name: /Đảo Biscoe/ })).toBeInTheDocument();
    await next();
    expect(screen.getByTestId('z-formula')).toHaveTextContent('z = (40 − 40) ÷ 5 = 0 → ô 1');
  });
});
