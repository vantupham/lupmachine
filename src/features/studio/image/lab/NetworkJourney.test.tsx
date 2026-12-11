import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import type { ClassRecord, SampleRecord, StoredImage } from '@/storage/db';
import { useModeStore } from '@/ui/mode-store';
import { NetworkMap } from './NetworkMap';
import type { NetworkJourneyData } from './NetworkJourney';

const CHANNELS = 3;

vi.mock('../image-codec.browser', () => ({
  decodeStoredImage: vi.fn(async () => ({ width: 224, height: 224, data: new Uint8ClampedArray(224 * 224 * 4) })),
}));

const extractLayers = vi.fn(async (_image: unknown, names: string[]) =>
  names.map((layer, i) => {
    const size = 112 >> i;
    // kênh c ở ô thứ n có giá trị c + 1 (kênh 3 mạnh nhất), riêng tầng cuối ô đầu của kênh 3 thêm 49
    const data = Float32Array.from({ length: size * size * CHANNELS }, (_, k) => (k % CHANNELS) + 1);
    if (size === 7) data[2] = 3 + 49;
    return { layer, height: size, width: size, channels: CHANNELS, data };
  }),
);

vi.mock('../feature-loader.browser', () => ({
  loadFeatureExtractor: vi.fn(async () => ({ extractLayers })),
}));

const image: StoredImage = { bytes: new Uint8Array([1]).buffer, mime: 'image/png', width: 224, height: 224 };
const CLASSES: ClassRecord[] = [
  { id: 'c1', projectId: 'p', name: 'Mèo', order: 0 } as ClassRecord,
  { id: 'c2', projectId: 'p', name: 'Chó', order: 1 } as ClassRecord,
];
const SAMPLES: SampleRecord[] = [
  { id: 's1', projectId: 'p', classId: 'c1', split: 'train', image } as SampleRecord,
  { id: 's2', projectId: 'p', classId: 'c2', split: 'train', image } as SampleRecord,
];
const VECTOR = Float32Array.from({ length: 1280 }, (_, j) => (j < 2 ? 2 : 0));
/** Lớp Mèo: W[0, 0] = 1, W[0, 1] = 0,5; lớp Chó toàn 0. */
const PARAMS: SoftmaxParams = { numClasses: 2, dim: 1280, weights: Float32Array.from({ length: 2560 }, (_, i) => (i === 0 ? 1 : i === 1 ? 0.5 : 0)), bias: new Float32Array(2) };

function journey(overrides: Partial<NetworkJourneyData> = {}): NetworkJourneyData {
  return { sample: SAMPLES[0], samples: SAMPLES, classes: CLASSES, features: new Map([['s1', VECTOR]]), params: PARAMS, epoch: 12, onSelect: () => undefined, ...overrides };
}

const next = () => userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  useModeStore.setState({ mode: 'explore' });
  extractLayers.mockClear();
});

describe('Ảnh đi qua mạng (bước 4, dự án ảnh)', () => {
  test('chặng Ảnh vào chưa tải mạng; tới chặng 112 × 112 thì tự mở và hiện các kênh sáng nhất', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey()} />);
    expect(screen.getByTestId('journey-input-count')).toHaveTextContent('150.528 số');
    expect(extractLayers).not.toHaveBeenCalled();

    await next();
    expect(await screen.findByTestId('journey-layer-shape')).toHaveTextContent('Tầng Conv1_relu: 112 × 112 × 3');
    expect(screen.getAllByTestId('journey-channel').map((li) => li.textContent)).toEqual(['Kênh 3', 'Kênh 2', 'Kênh 1']);
    expect(extractLayers).toHaveBeenCalledTimes(1);
  });

  test('bấm một khối trên sơ đồ thì nhảy tới chặng của nhóm khối đó, khối được tô', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey()} />);
    const block = screen.getByRole('button', { name: 'Khối 7: đầu ra 14 × 14 × 24, đóng băng' });
    await userEvent.click(block);
    expect(block).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByTestId('journey-layer-shape')).toHaveTextContent('block_13_expand_relu: 14 × 14 × 3');
    expect(screen.getByTestId('network-detail')).toHaveTextContent('Khối 7: đầu ra 14 × 14 × 24');
  });

  test('lấy trung bình: 49 số của kênh mạnh nhất cộng lại chia 49 ra một ô của vector', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey()} />);
    await userEvent.click(screen.getByRole('button', { name: /Lấy trung bình/ }));
    expect(await screen.findByTestId('journey-pool-sum')).toHaveTextContent('Kênh 3: cộng 49 số = 196, chia 49 = 4');
    expect(within(screen.getByTestId('journey-pool-grid')).getAllByRole('listitem')).toHaveLength(49);
    expect(screen.getByText('Số này là ô 3 của vector.')).toBeInTheDocument();
  });

  test('tầng Dense: các tích W·x của lớp đúng, điểm và xác suất theo trọng số của epoch đang xem', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey()} />);
    await userEvent.click(screen.getByTestId('network-dense'));
    const terms = screen.getByTestId('journey-dense-terms');
    expect(terms).toHaveTextContent('W[1, 1] · x[1] = 1 × 2 = 2');
    expect(terms).toHaveTextContent('W[1, 2] · x[2] = 0,5 × 2 = 1');
    expect(screen.getByTestId('journey-dense-logit')).toHaveTextContent('điểm của Mèo: 3');
    expect(screen.getByTestId('journey-proba')).toHaveTextContent('0,953');
    expect(screen.getByTestId('journey-epoch-note')).toHaveTextContent('epoch 12');
    expect(extractLayers).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Chó' }));
    expect(screen.getByTestId('journey-dense-logit')).toHaveTextContent('điểm của Chó: 0');
  });

  test('chưa huấn luyện: dùng trọng số khởi tạo của epoch 0', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey({ params: null, epoch: null })} />);
    await userEvent.click(screen.getByTestId('network-dense'));
    expect(screen.getByTestId('journey-epoch-note')).toHaveTextContent('Chưa học');
    expect(screen.getByTestId('journey-dense-terms').children).toHaveLength(4);
  });

  test('vào chặng bằng nút Tiếp thì khối cuối của nhóm được đánh dấu, khớp với khung chi tiết', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey()} />);
    await next();
    const pressed = screen.getAllByRole('button', { pressed: true }).filter((el) => el.getAttribute('aria-label')?.includes('đóng băng'));
    expect(pressed).toHaveLength(1);
    expect(screen.getByTestId('network-detail')).toHaveTextContent(pressed[0]!.getAttribute('aria-label')!.split(',')[0]!);
  });

  test('vector sai độ dài thì cũng nhắc bấm nút ở Bước 3', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey({ features: new Map([['s1', new Float32Array(10)]]) })} />);
    await userEvent.click(screen.getByTestId('network-dense'));
    expect(screen.getByText(/Ảnh này chưa thành vector/)).toBeInTheDocument();
  });

  test('ảnh chưa thành vector thì nhắc bấm nút ở Bước 3', async () => {
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey({ features: new Map() })} />);
    await userEvent.click(screen.getByTestId('network-dense'));
    expect(screen.getByText(/Ảnh này chưa thành vector/)).toBeInTheDocument();
  });

  test('tải mạng lỗi thì báo lỗi, các chặng khác vẫn xem được', async () => {
    extractLayers.mockRejectedValueOnce(new Error('hết bộ nhớ'));
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey()} />);
    await next();
    expect(await screen.findByRole('alert')).toHaveTextContent('hết bộ nhớ');
    await userEvent.click(screen.getByTestId('network-dense'));
    expect(screen.getByTestId('journey-dense-terms')).toBeInTheDocument();
  });

  test('đổi ảnh ở ô chọn thì báo ra ngoài', async () => {
    const onSelect = vi.fn();
    render(<NetworkMap classNames={['Mèo', 'Chó']} isTraining={false} inputImage={image} journey={journey({ onSelect })} />);
    await userEvent.selectOptions(screen.getByLabelText('Ảnh đang xem'), 's2');
    expect(onSelect).toHaveBeenCalledWith(SAMPLES[1]);
  });
});
