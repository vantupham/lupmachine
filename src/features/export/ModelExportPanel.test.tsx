import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { readZip } from '@/core/project-file/zip';
import { tabularModel, textModel } from '@/core/model-export/package/fixtures.test-util';
import type { ModelFile } from '@/core/model-export/schema';
import { RepositoriesProvider, type Repositories } from '@/storage/repository-context';
import { EMPTY_MODEL_CARD, type ModelCardFields } from '@/storage/schemas/model-card';
import '@/i18n';
import { LUP_MODEL_ITEM_KEYS, lupModelZip } from './lup-model-zip';
import { ModelExportPanel } from './ModelExportPanel';

const FULL_CARD: ModelCardFields = { authors: 'Nhóm 1', purpose: 'a', data: 'b', performance: 'c', limitations: 'd', affected: 'f', misuse: 'e' };

function renderPanel(options: { card: ModelCardFields | null; build: () => ModelFile; includesTrainingData?: boolean }) {
  const repositories = { modelCards: { get: async () => options.card && { ...options.card, projectId: 'p1', updatedAt: '' }, save: vi.fn() } } as unknown as Repositories;
  return render(
    <MemoryRouter>
      <RepositoriesProvider repositories={repositories}>
        <ModelExportPanel
          projectId="p1"
          projectName="Câu chủ đề"
          buildZip={lupModelZip(options.build)}
          itemKeys={LUP_MODEL_ITEM_KEYS}
          includesTrainingData={options.includesTrainingData ?? false}
        />
      </RepositoriesProvider>
    </MemoryRouter>,
  );
}

describe('ModelExportPanel', () => {
  let created: Blob[];
  let clicked: string[];

  beforeEach(() => {
    created = [];
    clicked = [];
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn((blob: Blob) => {
        created.push(blob);
        return 'blob:lup-test';
      }),
      revokeObjectURL: vi.fn(),
    }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('tải gói .zip có mô hình, thư viện chạy thật và thẻ mô hình', async () => {
    const { file } = textModel('naive-bayes');
    renderPanel({ card: FULL_CARD, build: () => file });
    await userEvent.click(screen.getByRole('button', { name: 'Tải gói mô hình (.zip)' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Đã tạo gói mô hình \(\d+ kB\)/);
    expect(clicked).toEqual(['cau-chu-de-mo-hinh.zip']);
    const zip = new Uint8Array(await created[0]!.arrayBuffer());
    const entries = readZip(zip, { maxArchiveBytes: 50e6, maxEntries: 50, maxTotalBytes: 50e6 }, () => 50e6);
    const text = (name: string) => new TextDecoder().decode(entries.get(name));
    expect(JSON.parse(text('lup-model.json'))).toEqual(file);
    expect(text('lup-runtime.js')).toContain('LUP');
    expect(text('model-card.md')).toContain('Nhóm 1');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  test('thẻ mô hình chưa đủ: nhắc kèm liên kết nhưng vẫn cho tải (không có model-card.md khi chưa có thẻ)', async () => {
    renderPanel({ card: null, build: () => textModel('logistic').file });
    expect(await screen.findByRole('note')).toHaveTextContent('Thẻ mô hình chưa điền đủ');
    expect(screen.getByRole('link', { name: 'Điền thẻ mô hình' })).toHaveAttribute('href', '/studio/p1/the-mo-hinh');
    await userEvent.click(screen.getByRole('button', { name: 'Tải gói mô hình (.zip)' }));
    await screen.findByRole('status');
    const entries = readZip(new Uint8Array(await created[0]!.arrayBuffer()), { maxArchiveBytes: 50e6, maxEntries: 50, maxTotalBytes: 50e6 }, () => 50e6);
    expect(entries.has('model-card.md')).toBe(false);
  });

  test('thẻ trống một phần vẫn bị nhắc', async () => {
    renderPanel({ card: { ...EMPTY_MODEL_CARD, purpose: 'x' }, build: () => textModel('logistic').file });
    expect(await screen.findByRole('note')).toBeInTheDocument();
  });

  test('k-NN mang dữ liệu Huấn luyện: phải tích xác nhận rồi mới tải được', async () => {
    renderPanel({ card: FULL_CARD, build: () => tabularModel('knn').file, includesTrainingData: true });
    const button = screen.getByRole('button', { name: 'Tải gói mô hình (.zip)' });
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: /chứa toàn bộ dữ liệu Huấn luyện/ }));
    expect(button).toBeEnabled();
    await userEvent.click(button);
    await screen.findByRole('status');
    expect(clicked).toHaveLength(1);
  });

  test('lỗi khi dựng mô hình được báo rõ, không tải gì', async () => {
    renderPanel({
      card: FULL_CARD,
      build: () => {
        throw new Error('Không xuất được mô hình: tên cột quá dài');
      },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Tải gói mô hình (.zip)' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tạo được gói mô hình: Không xuất được mô hình: tên cột quá dài');
    expect(clicked).toEqual([]);
  });
});
