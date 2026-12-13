import { readZip } from '@/core/project-file/zip';
import { EMPTY_MODEL_CARD } from '@/storage/schemas/model-card';
import { parseModelFile } from '../schema';
import { packageFileName } from '../package-name';
import { buildModelPackage, packageFiles } from './build-package';
import { audioModel, poseModel, tabularModel, textModel } from './fixtures.test-util';

const RUNTIME = '/* lup-runtime */';
const HARDWARE = ['HUONG-DAN-MACH.md', 'examples/arduino/arduino.ino', 'examples/microbit-makecode.ts', 'examples/yolobit-main.py'];
const CARD = { ...EMPTY_MODEL_CARD, authors: 'Nhóm 3', purpose: 'Phân loại câu theo chủ đề', limitations: 'Câu quá ngắn' };

describe('packageFiles', () => {
  test('gói văn bản: đủ tệp, mô hình đọc lại được, model-data.js là JavaScript gán LUP_MODEL', () => {
    const { file } = textModel('naive-bayes');
    const files = packageFiles({ file, runtime: RUNTIME, modelCard: null });
    expect(Object.keys(files).sort()).toEqual(
      ['NOTICE.txt', 'README.md', 'examples/predict.js', 'examples/predict.py', 'index.html', 'lup-model.json', 'lup-runtime.js', 'model-data.js', ...HARDWARE].sort(),
    );
    expect(parseModelFile(JSON.parse(files['lup-model.json']!)).ok).toBe(true);
    expect(files['lup-runtime.js']).toBe(RUNTIME);
    const sandbox: { LUP_MODEL?: unknown } = {};
    new Function('window', `${files['model-data.js']!}\nwindow.LUP_MODEL = LUP_MODEL;`)(sandbox);
    expect(sandbox.LUP_MODEL).toEqual(file);
  });

  test('gói âm thanh: trang thu âm riêng, không kèm mã mẫu bảng số / Python; README nói rõ 16 kHz và quyền riêng tư k-NN', () => {
    const { file } = audioModel('knn');
    const files = packageFiles({ file, runtime: RUNTIME, modelCard: null });
    expect(Object.keys(files).sort()).toEqual(['NOTICE.txt', 'README.md', 'index.html', 'lup-model.json', 'lup-runtime.js', 'model-data.js', ...HARDWARE].sort());
    expect(files['index.html']).toContain('Thu âm 1,5 giây');
    expect(files['index.html']).not.toContain('innerHTML');
    expect(files['README.md']).toContain('phân loại âm thanh');
    expect(files['README.md']).toContain('16 kHz');
    expect(files['README.md']).toContain('không chứa âm thanh gốc');
    expect(files['README.md']).not.toContain('predict.py');
  });

  test.each(['body', 'hand'] as const)('gói tư thế %s: trang camera riêng kèm lup-vision.js và detector-data.js, NOTICE ghi giấy phép Apache-2.0', (pose) => {
    const { file } = poseModel(pose, 'logistic');
    const files = packageFiles({ file, runtime: RUNTIME, modelCard: null, pose: { vision: '/* vision */', detectorData: 'var LUP_POSE_DETECTOR = {};' } });
    expect(Object.keys(files).sort()).toEqual(['NOTICE.txt', 'README.md', 'detector-data.js', 'index.html', 'lup-model.json', 'lup-runtime.js', 'lup-vision.js', 'model-data.js', ...HARDWARE].sort());
    const html = files['index.html']!;
    for (const script of ['lup-runtime.js', 'lup-vision.js', 'model-data.js', 'detector-data.js']) expect(html).toContain(`<script src="${script}"></script>`);
    expect(html).not.toContain('innerHTML');
    expect(files['NOTICE.txt']).toContain('Apache-2.0');
    expect(files['README.md']).toContain('phân loại tư thế');
    expect(files['README.md']).toContain('LUPVision.loadPoseDetector');
    expect(files['README.md']).toContain(pose === 'hand' ? 'guide: true' : 'mirror: true');
    expect(files['README.md']).toContain('không chứa ảnh hay video');
  });

  test('chỉ gói tư thế mới kèm mô hình nhận dạng khớp', () => {
    expect(() => packageFiles({ file: poseModel('body', 'knn').file, runtime: RUNTIME, modelCard: null })).toThrow('Gói tư thế cần');
    expect(() => packageFiles({ file: textModel('naive-bayes').file, runtime: RUNTIME, modelCard: null, pose: { vision: '', detectorData: '' } })).toThrow('Gói tư thế cần');
  });

  test('trang index.html không chứa chữ nào lấy từ mô hình (dựng bằng textContent khi chạy)', () => {
    const { file } = tabularModel('tree');
    const html = packageFiles({ file, runtime: RUNTIME, modelCard: null })['index.html']!;
    expect(html).toContain('<script src="lup-runtime.js"></script>');
    expect(html).toContain('<script src="model-data.js"></script>');
    expect(html).not.toContain('innerHTML');
    expect(html).not.toContain(file.classNames[0]);
  });

  test('cây quyết định kèm mã if/else JS và Python; thẻ mô hình thành model-card.md', () => {
    const { file } = tabularModel('tree');
    const files = packageFiles({ file, runtime: RUNTIME, modelCard: CARD });
    expect(files['examples/tree.js']).toContain('function du_doan(x)');
    expect(files['examples/tree.js']).toContain('module.exports = { du_doan };');
    expect(files['examples/tree.py']).toContain('def du_doan(x):');
    expect(files['model-card.md']).toContain('Phân loại câu theo chủ đề');
    expect(files['model-card.md']).toContain('_(chưa điền)_');
    expect(files['README.md']).toContain('Người làm: Nhóm 3');
  });

  test('README: lớp và tên không dấu, kết quả, lời gọi mẫu, cảnh báo quyền riêng tư của k-NN', () => {
    const knn = tabularModel('knn');
    const readme = packageFiles({ file: knn.file, runtime: RUNTIME, modelCard: null })['README.md']!;
    expect(readme).toContain(`${knn.file.classNames[0]} (\`${knn.file.classSlugs[0]}\`)`);
    expect(readme).toMatch(/Độ chính xác: \d+ % trên tập Huấn luyện, \d+ % trên tập Kiểm tra/);
    expect(readme).toContain('chứa toàn bộ các dòng dữ liệu Huấn luyện');
    expect(readme).toContain('model.predict({"Dài cánh (mm)": ');
    expect(readme).toContain('Thẻ mô hình chưa được điền');

    const linear = packageFiles({ file: tabularModel('linear').file, runtime: RUNTIME, modelCard: null })['README.md']!;
    expect(linear).toContain('R² (1 = dự đoán hoàn hảo)');
    expect(linear).toContain('không chứa dòng dữ liệu gốc');

    const text = packageFiles({ file: textModel('logistic').file, runtime: RUNTIME, modelCard: null })['README.md']!;
    expect(text).toContain('model.predict("Câu cần phân loại")');
    expect(text).toContain('bộ từ vựng được lấy từ các câu Huấn luyện');
  });
});

describe('buildModelPackage', () => {
  test('tệp zip mở lại được và giữ nguyên nội dung', () => {
    const { file } = textModel('logistic');
    const zip = buildModelPackage({ file, runtime: RUNTIME, modelCard: CARD });
    const entries = readZip(zip, { maxArchiveBytes: 50e6, maxEntries: 50, maxTotalBytes: 50e6 }, () => 50e6);
    const decoder = new TextDecoder();
    expect(decoder.decode(entries.get('lup-runtime.js'))).toBe(RUNTIME);
    expect(JSON.parse(decoder.decode(entries.get('lup-model.json')))).toEqual(file);
    expect(entries.has('model-card.md')).toBe(true);
  });

  test('tên tệp tải về không dấu', () => {
    expect(packageFileName('Phân loại câu!')).toBe('phan-loai-cau-mo-hinh.zip');
  });
});
