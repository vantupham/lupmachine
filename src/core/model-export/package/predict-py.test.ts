/**
 * Chạy predict.py bằng Python THẬT (python3 trên CI) và so với hàm dự đoán của LUP.
 * Máy không có Python thì bỏ qua (CI ubuntu-latest luôn có python3).
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import predictPy from './predict.py?raw';
import { createTabularPredictor, createTextPredictor, type ClassPrediction, type Prediction } from '../predict';
import { ALL_TABULAR_KINDS, tabularModel, textModel } from './fixtures.test-util';
import type { ModelFile } from '../schema';

const PYTHON = ['python3', 'python'].find((cmd) => spawnSync(cmd, ['--version']).status === 0);
const TOLERANCE = 1e-9;

const DRIVER = `
import json, sys
from predict import load_model
model_path, cases_path = sys.argv[1], sys.argv[2]
model = load_model(model_path)
cases = json.load(open(cases_path, encoding="utf-8"))
out = []
for case in cases:
    try:
        out.append(model.predict(case))
    except Exception as e:
        out.append({"error": str(e)})
sys.stdout.buffer.write(json.dumps(out, ensure_ascii=False).encode("utf-8"))
`;

function runPython(file: ModelFile, cases: readonly unknown[]): (Prediction | { error: string })[] {
  const dir = mkdtempSync(join(tmpdir(), 'lup-py-'));
  try {
    writeFileSync(join(dir, 'predict.py'), predictPy);
    writeFileSync(join(dir, 'driver.py'), DRIVER);
    writeFileSync(join(dir, 'model.json'), JSON.stringify(file));
    writeFileSync(join(dir, 'cases.json'), JSON.stringify(cases));
    const r = spawnSync(PYTHON as string, [join(dir, 'driver.py'), join(dir, 'model.json'), join(dir, 'cases.json')], {
      cwd: dir,
      // thư mục tạm chỉ chứa các tệp do kiểm thử này ghi ra
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      encoding: 'utf8',
      timeout: 60_000,
    });
    if (r.status !== 0) throw new Error(`Python lỗi: ${r.stderr}`);
    return JSON.parse(r.stdout) as (Prediction | { error: string })[];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function expectClose(got: Prediction | { error: string }, expected: Prediction): void {
  expect(got).not.toHaveProperty('error');
  if ('value' in expected) {
    expect(Math.abs((got as { value: number }).value - expected.value)).toBeLessThan(TOLERANCE * Math.max(1, Math.abs(expected.value)));
    return;
  }
  const g = got as ClassPrediction;
  expect(g.index).toBe(expected.index);
  expect(g.label).toBe(expected.label);
  expect(g.slug).toBe(expected.slug);
  g.probabilities.forEach((p, k) => expect(Math.abs(p - (expected.probabilities[k] as number))).toBeLessThan(TOLERANCE));
}

describe.skipIf(!PYTHON)('predict.py (Python thuần)', () => {
  test.each([
    ['naive-bayes', 'topics'],
    ['logistic', 'topics'],
    ['naive-bayes', 'canteen'],
    ['logistic', 'canteen'],
  ] as const)('văn bản %s (%s): trùng khớp LUP trên mọi câu', (kind, which) => {
    const { file, inputs } = textModel(kind, which);
    const reference = createTextPredictor(file);
    runPython(file, inputs).forEach((got, i) => expectClose(got, reference.predict(inputs[i] as string)));
  });

  test.each(ALL_TABULAR_KINDS)('bảng số %s: trùng khớp LUP trên mọi dòng', (kind) => {
    const { file, inputs } = tabularModel(kind);
    const reference = createTabularPredictor(file);
    runPython(file, inputs).forEach((got, i) => expectClose(got, reference.predict(inputs[i]!)));
  });

  test('nhận số thật, dấu phẩy thập phân; báo lỗi cột thiếu hoặc sai như LUP', () => {
    const { file } = tabularModel('logistic', 'iris');
    const reference = createTabularPredictor(file);
    const row = { 'Dài đài hoa (cm)': 5.1, 'Rộng đài hoa (cm)': '3,5', 'Dài cánh hoa (cm)': 1.4, 'Rộng cánh hoa (cm)': 0.2 };
    const [ok, missing, bad] = runPython(file, [row, { ...row, 'Dài cánh hoa (cm)': '' }, { ...row, 'Rộng đài hoa (cm)': 'rộng' }]);
    expectClose(ok!, reference.predict(row));
    expect(missing).toEqual({ error: 'Thiếu giá trị ở cột "Dài cánh hoa (cm)"' });
    expect((bad as { error: string }).error).toContain('cần một con số');
  });

  test('viết số giống String() của JavaScript (để so với giá trị cột phân loại)', () => {
    const numbers = [1, 5.1, 1e-5, 1.5e-7, 1e-7, 1e-6, 2.5e-6, 1e21, 1.5e300, -2.5e-8, 0.1, 123456789012.5, 3e20, 5e-324, -0, Number.MAX_VALUE];
    const script = `import json, sys\nfrom predict import js_number_text\nsys.stdout.write(json.dumps([js_number_text(float(x)) for x in json.loads(sys.argv[1])]))`;
    const dir = mkdtempSync(join(tmpdir(), 'lup-py-'));
    try {
      writeFileSync(join(dir, 'predict.py'), predictPy);
      writeFileSync(join(dir, 'format_check.py'), script);
      const r = spawnSync(PYTHON as string, [join(dir, 'format_check.py'), JSON.stringify(numbers)], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
      expect(r.stderr).toBe('');
      expect(JSON.parse(r.stdout)).toEqual(numbers.map(String));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('số khổng lồ: hồi quy logistic 2 lớp không báo lỗi tràn số (như Math.exp); giá trị vô cực báo lỗi như LUP', () => {
    const { file } = textModel('logistic', 'canteen');
    expect(file.classNames).toHaveLength(2);
    const model = file.model as { weights: number[][] };
    model.weights[0] = model.weights[0]!.map((w) => w * 1e300);
    const reference = createTextPredictor(file);
    const inputs = ['Cơm ngon, cô bán hàng vui vẻ.', 'Phải chờ rất lâu, bàn ăn bẩn.'];
    runPython(file, inputs).forEach((got, i) => expectClose(got, reference.predict(inputs[i]!)));

    const linear = tabularModel('linear').file;
    const huge = { 'Dài cánh (mm)': '1e999', Loài: 'Adelie' };
    expect(() => createTabularPredictor(linear).predict(huge)).toThrow('số tràn');
    expect(runPython(linear, [huge])).toEqual([{ error: 'Giá trị quá lớn, mô hình không tính được (số tràn)' }]);
  });
});
