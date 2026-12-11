import { render, screen } from '@testing-library/react';
import i18n from '@/i18n';
import type { EpochSnapshot, SoftmaxParams } from '@/core/ml/softmax-regression';
import type { SampleRecord } from '@/storage/db';
import { EpochPrediction } from './EpochPrediction';

const sample = { id: 's1', classId: 'c1', split: 'train', image: { bytes: new Uint8Array([1]).buffer, mime: 'image/png', width: 1, height: 1 } } as SampleRecord;
/** Điểm lớp 0 = a·x[0]; x = [1, 0] nên a > 0 thì đoán lớp 0. */
const paramsWith = (a: number): SoftmaxParams => ({ numClasses: 2, dim: 2, weights: Float32Array.from([a, 0, 0, 0]), bias: new Float32Array(2) });
const snap = (epoch: number, a: number): EpochSnapshot => ({ epoch, params: paramsWith(a), train: { loss: 0, accuracy: 0 }, test: null });
const SNAPSHOTS = [snap(0, -1), snap(1, 1), snap(2, 2)];

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

describe('EpochPrediction (bước 4, dự án ảnh)', () => {
  test('epoch đang xem đoán sai: nói máy đoán gì và lớp đúng được bao nhiêu', () => {
    render(<EpochPrediction sample={sample} vector={Float32Array.from([1, 0])} label={0} classNames={['Mèo', 'Chó']} snapshots={SNAPSHOTS} epoch={0} />);
    expect(screen.getByTestId('epoch-prediction-status')).toHaveTextContent('Epoch 0: máy đoán Chó (73,1%), nhưng ảnh là Mèo (26,9%).');
    expect(screen.getByTestId('epoch-prediction-settled')).toHaveTextContent('Từ epoch 1, máy luôn đoán đúng ảnh này là Mèo.');
  });

  test('chưa chọn epoch thì xem epoch cuối; cuối cùng vẫn sai thì nói rõ', () => {
    render(<EpochPrediction sample={sample} vector={Float32Array.from([1, 0])} label={1} classNames={['Mèo', 'Chó']} snapshots={SNAPSHOTS} epoch={null} />);
    expect(screen.getByTestId('epoch-prediction-status')).toHaveTextContent(/^Epoch 2: máy đoán Mèo/);
    expect(screen.getByTestId('epoch-prediction-settled')).toHaveTextContent('Tới epoch cuối, máy vẫn chưa đoán đúng ảnh này là Chó.');
  });
});
