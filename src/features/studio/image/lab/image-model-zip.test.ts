import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { FEATURE_DIM } from '@/core/ml/feature-model';
import { initParams } from '@/core/ml/softmax-regression';
import { createRng } from '@/core/random/seeded-rng';
import { imageModelZip } from './image-model-zip';

const MODEL_DIR = join(process.cwd(), 'public', 'models', 'mobilenet-v2-035');
const META = { project: 'Thú cưng', appVersion: '0.1.0', createdAt: '2026-12-13T08:00:00.000Z' };
const HEAD = { params: initParams(FEATURE_DIM, 2, createRng(3)), classNames: ['Mèo', 'Chó'], metrics: { train: 1, test: null } };

function serveModels(status = 200) {
  const fetchMock = vi.fn(async (url: string) => {
    const name = url.split('/').pop() as string;
    return new Response(status === 200 ? readFileSync(join(MODEL_DIR, name)) : null, { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('imageModelZip', () => {
  test('đọc MobileNet của Studio rồi ráp gói có tfjs/ đúng nhãn', async () => {
    const fetchMock = serveModels();
    const zip = await imageModelZip(HEAD)(META, null);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/models/mobilenet-v2-035/model.json', '/models/mobilenet-v2-035/group1-shard1of1.bin']);
    const entries = unzipSync(zip);
    expect(JSON.parse(strFromU8(entries['tfjs/metadata.json']!))).toMatchObject({ labels: ['Mèo', 'Chó'], modelName: 'Thú cưng' });
    expect(entries['tfjs/weights.bin']!.byteLength).toBe(readFileSync(join(MODEL_DIR, 'group1-shard1of1.bin')).byteLength + (FEATURE_DIM * 2 + 2) * 4);
  });

  test('không tải được mô hình nền thì báo lỗi rõ', async () => {
    serveModels(404);
    await expect(imageModelZip(HEAD)(META, null)).rejects.toThrow('Không tải được mô hình nền MobileNet (404)');
  });
});
