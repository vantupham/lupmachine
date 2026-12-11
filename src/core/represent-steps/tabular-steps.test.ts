import type { PreparedData } from '@/core/tabular/prepare';
import { tabularRows, tabularVectorSteps } from './tabular-steps';
import { maxAbsValue } from './vector-cell';

/** Hai cột số và một cột chữ (3 giá trị): vector 5 ô. */
const DATA: PreparedData = {
  task: 'classification',
  target: 'Loài',
  encoders: [
    { kind: 'numeric', name: 'Mỏ', mean: 40, std: 5 },
    { kind: 'categorical', name: 'Đảo', categories: ['Biscoe', 'Dream', 'Torgersen'] },
    { kind: 'numeric', name: 'Cân nặng', mean: 4000, std: 500 },
  ],
  featureNames: ['Mỏ', 'Đảo = Biscoe', 'Đảo = Dream', 'Đảo = Torgersen', 'Cân nặng'],
  classNames: ['A', 'B'],
  train: {
    raw: [[45, 0, 1, 0, 3500], [35, 1, 0, 0, 4500]],
    scaled: [[1, 0, 1, 0, -1], [-1, 1, 0, 0, 1]],
    y: [0, 1],
    rowNumbers: [4, 1],
  },
  test: { raw: [[40, 0, 0, 1, 4000]], scaled: [[0, 0, 0, 1, 0]], y: [0], rowNumbers: [2] },
  dropped: 0,
};

describe('tabularVectorSteps', () => {
  test('ghép các ô theo đúng thứ tự mô hình nhận, mỗi ô nhớ cột gốc', () => {
    const steps = tabularVectorSteps(DATA, 'train', 0)!;

    expect(steps.rowNumber).toBe(4);
    expect(steps.cells.map((c) => c.value)).toEqual(DATA.train.scaled[0]);
    expect(steps.cells.map((c) => c.label)).toEqual(DATA.featureNames);
    expect(steps.cells.map((c) => c.source)).toEqual([0, 1, 1, 1, 2]);
  });

  test('cột số giữ giá trị gốc, trung bình, độ lệch chuẩn và z', () => {
    const [beak, , weight] = tabularVectorSteps(DATA, 'train', 0)!.pieces;

    expect(beak).toEqual({ kind: 'numeric', name: 'Mỏ', start: 0, original: 45, mean: 40, std: 5, z: 1 });
    expect(weight).toMatchObject({ kind: 'numeric', start: 4, original: 3500, z: -1 });
  });

  test('cột chữ đổi về giá trị gốc và hàng 0/1', () => {
    const island = tabularVectorSteps(DATA, 'test', 0)!.pieces[1];

    expect(island).toEqual({ kind: 'categorical', name: 'Đảo', start: 1, original: 'Torgersen', categories: ['Biscoe', 'Dream', 'Torgersen'], bits: [0, 0, 1] });
  });

  test('trả null khi dòng không tồn tại', () => {
    expect(tabularVectorSteps(DATA, 'test', 5)).toBeNull();
  });
});

describe('tabularRows', () => {
  test('gộp hai tập và xếp theo số dòng gốc', () => {
    expect(tabularRows(DATA)).toEqual([
      { split: 'train', index: 1, rowNumber: 1 },
      { split: 'test', index: 0, rowNumber: 2 },
      { split: 'train', index: 0, rowNumber: 4 },
    ]);
  });
});

describe('maxAbsValue', () => {
  test('lấy độ lớn lớn nhất, không bao giờ bằng 0', () => {
    expect(maxAbsValue([{ value: -3 }, { value: 2 }])).toBe(3);
    expect(maxAbsValue([{ value: 0 }])).toBeGreaterThan(0);
  });
});
