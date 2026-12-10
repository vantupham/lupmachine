import { configure, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { useModeStore } from '@/ui/mode-store';
import { useStepDetailsStore } from '@/features/studio/step-details';
import type { StoredImage } from '@/storage/db';
import { createTestRepository, renderApp, type TestRepositories } from '../../../../tests/setup/render';
import * as loader from './feature-loader.browser';

const SIZE = 224;
const GRID = 16;
const CELL = SIZE / GRID;
const BORDER_GRAY = 128;
const FLAT = 1;

/** Ảnh giả: byte 0 = "màu" theo lớp, byte 1 = mã ảnh (hoa văn riêng), byte 2 = 1 nếu là ảnh trơn một màu. */
const imageOf = (tone: number, n: number, kind = 0): StoredImage => ({ bytes: new Uint8Array([tone, n, kind]).buffer, mime: 'image/jpeg', width: SIZE, height: SIZE });

/** Số giả ngẫu nhiên lặp lại được theo mã ảnh. */
function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Viền xám cố định (không có tín hiệu nền), bên trong là ô ngẫu nhiên theo mã ảnh → dấu vân tay mỗi ảnh một khác. */
function decodeFake(tone: number, n: number, kind: number) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4).fill(BORDER_GRAY);
  const next = rng(tone * 1000 + n + 1);
  const cells = Array.from({ length: GRID * GRID }, () => Math.round(next() * 255));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const gx = Math.floor(x / CELL);
      const gy = Math.floor(y / CELL);
      const isRing = gx === 0 || gy === 0 || gx === GRID - 1 || gy === GRID - 1;
      const v = kind === FLAT || isRing ? BORDER_GRAY : (cells[gy * GRID + gx] as number);
      data.fill(v, (y * SIZE + x) * 4, (y * SIZE + x) * 4 + 3);
      data[(y * SIZE + x) * 4 + 3] = 255;
    }
  }
  // điểm ảnh đầu tiên mang "màu" và mã ảnh cho bộ trích đặc trưng giả
  data.set([tone, n, 0, 255]);
  return { width: SIZE, height: SIZE, data };
}

vi.mock('./image-codec.browser', () => ({
  fileToStoredImage: vi.fn(),
  videoFrameToStoredImage: vi.fn(),
  decodeStoredImage: vi.fn(async (img: StoredImage) => {
    const [tone, n, kind] = new Uint8Array(img.bytes);
    return decodeFake(tone!, n!, kind!);
  }),
}));

function fakeVector(tone: number, n: number): Float32Array {
  const v = new Float32Array(1280);
  v[0] = tone / 255;
  v[1] = 1 - tone / 255;
  v[2] = (n % 7) / 50;
  return v;
}

vi.mock('./feature-loader.browser', () => ({
  loadFeatureExtractor: vi.fn(async () => ({
    modelId: 'mobilenet-v2-035',
    dispose: () => undefined,
    extract: async (images: { data: Uint8ClampedArray }[], onProgress?: (n: number) => void) => {
      onProgress?.(images.length);
      return images.map((img) => fakeVector(img.data[0]!, img.data[1]!));
    },
  })),
}));

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 10_000 });

const TRAIN_PER_CLASS = 12;
const TEST_PER_CLASS = 4;

let repos: TestRepositories;
let projectId: string;

/** Hai lớp, mỗi lớp 12 ảnh Huấn luyện + 4 ảnh Kiểm tra, mỗi ảnh một hoa văn. */
async function seed({ flat = 0, copiedToTest = 0 } = {}) {
  repos = createTestRepository();
  projectId = (await repos.repository.create({ name: 'Phân tích lỗi ảnh', projectType: 'image' })).id;
  for (const [ci, name] of ['Nhựa', 'Giấy'].entries()) {
    const c = await repos.dataset.addClass(projectId, name);
    const tone = ci === 0 ? 20 : 230;
    const mk = (split: 'train' | 'test', n: number, kind = 0) => ({ projectId, classId: c.id, split, source: 'upload' as const, image: imageOf(tone, n, kind) });
    const train = Array.from({ length: TRAIN_PER_CLASS }, (_, k) => mk('train', k));
    const test = Array.from({ length: TEST_PER_CLASS }, (_, k) => mk('test', TRAIN_PER_CLASS + k));
    const extra = ci === 0 ? [...Array.from({ length: flat }, (_, k) => mk('train', 100 + k, FLAT)), ...Array.from({ length: copiedToTest }, (_, k) => mk('test', k))] : [];
    await repos.dataset.addSamples([...train, ...test, ...extra]);
  }
}

const open = () => renderApp(`/studio/${projectId}`, repos.repository, repos.dataset, repos.experiments);
const auditPanel = () => screen.getByTestId('data-audit');
const row = (category: string) => within(auditPanel()).getByTestId(`audit-${category}`);

async function runAudit() {
  await userEvent.click(await screen.findByRole('button', { name: 'Phân tích lỗi' }));
  await screen.findByTestId('audit-verdict');
}

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  useModeStore.setState({ mode: 'expert' });
  useStepDetailsStore.setState({ isOpen: false });
  window.scrollTo = vi.fn();
});

describe('Phân tích lỗi (Studio ảnh)', () => {
  test('ảnh sạch: không có lỗi nặng, lời giải thích nói về ảnh', async () => {
    await seed();
    open();
    await runAudit();
    expect(screen.getByTestId('audit-verdict')).not.toHaveTextContent('Cần sửa trước');
    expect(row('noise')).toHaveAttribute('data-status', 'ok');
    expect(row('label')).toHaveAttribute('data-status', 'ok');
    expect(row('leak')).toHaveAttribute('data-status', 'ok');
    // 8 ảnh Kiểm tra: chưa đủ 10 để so hai tập
    expect(row('shift')).toHaveAttribute('data-status', 'na');
    expect(row('shift')).toHaveTextContent('Cần ít nhất 10 ảnh Kiểm tra.');
    await userEvent.click(within(row('leak')).getByRole('button', { name: /Rò rỉ dữ liệu/ }));
    expect(within(row('leak')).getByText(/dấu vân tay 256 bit/)).toBeInTheDocument();
  });

  test('ảnh trơn và ảnh chép sang Kiểm tra: báo nhiễu, rò rỉ, xóa từ bằng chứng', async () => {
    await seed({ flat: 1, copiedToTest: 2 });
    open();
    await runAudit();
    expect(screen.getByTestId('audit-verdict')).toHaveTextContent('Cần sửa trước');
    expect(row('leak')).toHaveAttribute('data-status', 'error');
    await userEvent.click(within(row('leak')).getByRole('button', { name: /Rò rỉ dữ liệu/ }));
    expect(within(row('leak')).getByTestId('audit-finding-duplicate-images-across')).toHaveTextContent('2 trên 10 ảnh Kiểm tra gần như y hệt một ảnh Huấn luyện.');

    expect(row('noise')).toHaveAttribute('data-status', 'warn');
    await userEvent.click(within(row('noise')).getByRole('button', { name: /Nhiễu, ngoại lệ/ }));
    expect(within(row('noise')).getByTestId('audit-finding-flat-images')).toHaveTextContent('1 ảnh gần như một màu (trơn, mờ hẳn hoặc chụp hỏng).');
    await userEvent.click(within(row('noise')).getAllByRole('button', { name: 'Xem bằng chứng (1)' })[0]!);
    expect(within(row('noise')).getByRole('img', { name: 'Ảnh của lớp “Nhựa”' })).toBeInTheDocument();

    await userEvent.click(within(row('noise')).getAllByRole('button', { name: 'Xóa mẫu này' })[0]!);
    expect(await screen.findByText('Đã xóa mẫu. Phân tích lại để xem kết quả mới.')).toBeInTheDocument();
    expect(await repos.dataset.listSamples(projectId)).toHaveLength(2 * (TRAIN_PER_CLASS + TEST_PER_CLASS) + 2);
  });

  test('không tải được mô hình: vẫn phân tích theo điểm ảnh và nói rõ', async () => {
    vi.mocked(loader.loadFeatureExtractor).mockRejectedValueOnce(new Error('mạng lỗi'));
    await seed({ flat: 1 });
    open();
    await runAudit();
    expect(await screen.findByText(/Không đọc được đặc trưng ảnh \(xem lỗi ở bước 3\)/)).toBeInTheDocument();
    expect(row('noise')).toHaveAttribute('data-status', 'warn');
    expect(row('label')).toHaveAttribute('data-status', 'na');
  });
});
