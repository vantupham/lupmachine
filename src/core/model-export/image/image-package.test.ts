import { unzipSync, strFromU8 } from 'fflate';
import { buildImagePackage, imagePackageFiles, type ImagePackageInput } from './image-package';

const CARD = { authors: 'Nhóm 3', purpose: 'Phân biệt mèo và chó', data: 'Ảnh tự chụp', performance: '', limitations: '', affected: '', misuse: '' };

function input(overrides: Partial<ImagePackageInput> = {}): ImagePackageInput {
  return {
    tm: { 'model.json': '{"format":"layers-model"}', 'weights.bin': Uint8Array.from([1, 2, 3, 4]), 'metadata.json': '{"labels":["Mèo","Chó"]}\n' },
    vision: 'var LUPVision = {};',
    project: 'Thú cưng',
    classNames: ['Mèo', 'Chó'],
    appVersion: '0.1.0',
    createdAt: '2026-12-13T08:00:00.000Z',
    metrics: { train: 0.98, test: 0.875 },
    modelCard: null,
    ...overrides,
  };
}

describe('gói mô hình ảnh', () => {
  test('có thư mục tfjs/ kiểu Teachable Machine, mã mẫu, hướng dẫn GitHub Pages', () => {
    expect(Object.keys(imagePackageFiles(input())).sort()).toEqual([
      'HUONG-DAN-GITHUB-PAGES.md',
      'HUONG-DAN-MACH.md',
      'NOTICE.txt',
      'README.md',
      'examples/arduino/arduino.ino',
      'examples/microbit-makecode.ts',
      'examples/ml5-p5.html',
      'examples/teachable-machine.html',
      'examples/yolobit-main.py',
      'index.html',
      'lup-vision.js',
      'model-data.js',
      'tfjs/metadata.json',
      'tfjs/model.json',
      'tfjs/weights.bin',
    ]);
  });

  test('README ghi lớp, độ chính xác, cách chạy máy chủ web và không chứa ảnh gốc', () => {
    const readme = imagePackageFiles(input())['README.md'] as string;
    expect(readme).toContain('2 lớp: Mèo, Chó');
    expect(readme).toContain('98 % trên tập Huấn luyện, 88 % trên tập Kiểm tra');
    expect(readme).toContain('python -m http.server');
    expect(readme).toContain('không chứa ảnh gốc');
    expect(readme).toContain('Thẻ mô hình chưa được điền');
  });

  test('kèm thẻ mô hình khi đã có', () => {
    const files = imagePackageFiles(input({ modelCard: CARD }));
    expect(files['model-card.md']).toContain('Phân biệt mèo và chó');
    expect(files['README.md']).toContain('Người làm: Nhóm 3');
  });

  test('mã mẫu trỏ tới thư mục tfjs/ và không chèn HTML từ tên lớp', () => {
    const files = imagePackageFiles(input());
    for (const name of ['examples/teachable-machine.html', 'examples/ml5-p5.html', 'index.html']) {
      const html = files[name] as string;
      if (name.startsWith('examples/')) expect(html).toContain('../tfjs/');
      expect(html).not.toContain('innerHTML');
    }
  });

  test('model-data.js chứa nhãn và trọng số base64 để index.html mở bằng file://', () => {
    const js = imagePackageFiles(input())['model-data.js'] as string;
    const data = new Function(`${js}; return LUP_IMAGE_MODEL;`)() as { project: string; labels: string[]; weights: string };
    expect(data).toMatchObject({ project: 'Thú cưng', labels: ['Mèo', 'Chó'], weights: 'AQIDBA==' });
    const html = imagePackageFiles(input())['index.html'] as string;
    expect(html).toContain('<script src="lup-vision.js"></script>');
    expect(html).not.toContain('fetch(');
  });

  test('zip giữ nguyên từng byte trọng số', () => {
    const entries = unzipSync(buildImagePackage(input()));
    expect(Array.from(entries['tfjs/weights.bin']!)).toEqual([1, 2, 3, 4]);
    expect(JSON.parse(strFromU8(entries['tfjs/metadata.json']!)).labels).toEqual(['Mèo', 'Chó']);
  });
});
