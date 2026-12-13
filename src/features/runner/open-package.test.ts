import { writeZip } from '@/core/project-file/zip';
import { buildModelPackage } from '@/core/model-export/package/build-package';
import { EMPTY_MODEL_CARD } from '@/storage/schemas/model-card';
import { audioModel, textModel } from '@/core/model-export/package/fixtures.test-util';
import { openModelPackage, PackageError } from './open-package';

const encoder = new TextEncoder();
const json = (value: unknown) => encoder.encode(JSON.stringify(value));

const IMAGE_MODEL_JSON = { modelTopology: { config: {} }, weightsManifest: [{ paths: ['weights.bin'], weights: [{ name: 'dense/kernel', shape: [1], dtype: 'float32' }] }] };

function imageZip(metadata: unknown, prefix = '', modelJson: unknown = IMAGE_MODEL_JSON): Uint8Array {
  return writeZip({
    [`${prefix}tfjs/model.json`]: json(modelJson),
    [`${prefix}tfjs/weights.bin`]: Uint8Array.from([1, 2, 3, 4]),
    [`${prefix}tfjs/metadata.json`]: json(metadata),
    [`${prefix}index.html`]: encoder.encode('<!doctype html>'),
  });
}

describe('mở gói mô hình (trang Chạy mô hình)', () => {
  test('gói .zip của LUP Machine: đọc lup-model.json và thẻ mô hình', () => {
    const { file } = textModel('naive-bayes');
    const zip = buildModelPackage({ file, runtime: '/* runtime */', modelCard: { ...EMPTY_MODEL_CARD, purpose: 'Phân loại góp ý' } });
    const opened = openModelPackage('goi.zip', zip);
    expect(opened.kind).toBe('lup');
    if (opened.kind !== 'lup') return;
    expect(opened.file).toEqual(file);
    expect(opened.modelCard).toContain('Phân loại góp ý');
  });

  test('riêng tệp lup-model.json cũng mở được', () => {
    const { file } = audioModel('logistic');
    const opened = openModelPackage('lup-model.json', json(file));
    expect(opened).toEqual({ kind: 'lup', file, modelCard: null });
  });

  test('gói ảnh (thư mục tfjs/), kể cả khi giải nén rồi nén lại trong một thư mục', () => {
    for (const prefix of ['', 'goi-anh/']) {
      const opened = openModelPackage('anh.zip', imageZip({ labels: ['Mèo', 'Chó'], modelName: 'Thú cưng' }, prefix));
      expect(opened).toMatchObject({ kind: 'image', project: 'Thú cưng', labels: ['Mèo', 'Chó'], modelJson: IMAGE_MODEL_JSON });
      if (opened.kind === 'image') expect([...opened.weights]).toEqual([1, 2, 3, 4]);
    }
  });

  test('tệp lạ hoặc hỏng bị từ chối với lời giải thích tiếng Việt', () => {
    expect(() => openModelPackage('x.json', encoder.encode('{hỏng'))).toThrow('không phải JSON hợp lệ');
    expect(() => openModelPackage('x.json', json({ format: 'khác' }))).toThrow(PackageError);
    expect(() => openModelPackage('x.zip', Uint8Array.from([1, 2, 3]))).toThrow('Không đọc được tệp nén');
    expect(() => openModelPackage('x.zip', writeZip({ 'a.txt': encoder.encode('a') }))).toThrow('Không thấy mô hình');
    expect(() => openModelPackage('anh.zip', imageZip({ labels: ['Một lớp'] }))).toThrow('tên lớp');
    expect(() => openModelPackage('anh.zip', imageZip({ labels: ['A', 'A'] }))).toThrow('tên lớp');
    expect(() => openModelPackage('anh.zip', imageZip({ labels: ['A', 'B\nC'] }))).toThrow('tên lớp');
  });

  test('mô hình ảnh khai báo trọng số không khớp weights.bin (hoặc sai khuôn) bị từ chối trước khi nạp', () => {
    const labels = { labels: ['A', 'B'] };
    const withWeights = (weights: unknown, paths: unknown = ['weights.bin']) => ({ ...IMAGE_MODEL_JSON, weightsManifest: [{ paths, weights }] });
    // khai báo một ma trận rất lớn trong khi weights.bin chỉ có 4 byte
    expect(() => openModelPackage('anh.zip', imageZip(labels, '', withWeights([{ name: 'k', shape: [100000, 100000], dtype: 'float32' }])))).toThrow('không khớp');
    expect(() => openModelPackage('anh.zip', imageZip(labels, '', withWeights([{ name: 'k', shape: [-1], dtype: 'float32' }])))).toThrow('không đúng khuôn');
    expect(() => openModelPackage('anh.zip', imageZip(labels, '', withWeights([{ name: 'k', shape: [1], dtype: 'int32' }])))).toThrow('không đúng khuôn');
    expect(() => openModelPackage('anh.zip', imageZip(labels, '', withWeights([{ name: 'k', shape: [1], dtype: 'float32' }], ['khac.bin'])))).toThrow('không đúng khuôn');
  });

  test('tên tệp lạ trùng tên thuộc tính của Object (constructor…) không lọt qua giới hạn cỡ', () => {
    const zip = writeZip({ constructor: new Uint8Array(10), 'goi/__proto__': new Uint8Array(10), 'lup-model.json': json(textModel('naive-bayes').file) });
    expect(openModelPackage('goi.zip', zip).kind).toBe('lup');
  });
});
