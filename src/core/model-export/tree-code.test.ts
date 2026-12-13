import penguinsCsv from '@/content/tabular/penguins.csv?raw';
import { parseCsv } from '@/core/tabular/csv';
import { summarizeColumns } from '@/core/tabular/columns';
import { prepareData } from '@/core/tabular/prepare';
import { DEFAULT_MODEL_SETTINGS, trainTabular } from '@/core/tabular/models';
import { exportTabularModel } from './export-model';
import { createTabularPredictor, type ClassPrediction } from './predict';
import { isTreeFile, treeToCode } from './tree-code';

const parsed = parseCsv(penguinsCsv);
if (!parsed.ok) throw new Error(parsed.error);
const t = parsed.table;
const prepared = prepareData(t, summarizeColumns(t), {
  target: 'Loài',
  features: ['Dài cánh (mm)', 'Đảo', 'Cân nặng (g)'],
  task: 'classification',
  testRatio: 0.2,
  seed: 3,
});
if (!prepared.ok) throw new Error(prepared.error.code);
const file = exportTabularModel(prepared.data, trainTabular(prepared.data, { ...DEFAULT_MODEL_SETTINGS, kind: 'tree', maxDepth: 4 }), {
  project: 'Chim cánh cụt',
  appVersion: '0.1.0',
  createdAt: '2026-12-13T00:00:00.000Z',
});
if (!isTreeFile(file)) throw new Error('cần cây');

describe('treeToCode', () => {
  test('mã JavaScript chạy được và cho cùng kết quả với mô hình trên mọi dòng dùng được', () => {
    const code = treeToCode(file, 'js');
    const duDoan = new Function(`${code}\nreturn du_doan;`)() as (x: Record<string, unknown>) => string;
    const predictor = createTabularPredictor(file);
    let checked = 0;
    for (const cells of t.rows) {
      const row = Object.fromEntries(t.headers.map((h, i) => [h, cells[i] as string]));
      let expected: string;
      try {
        expected = (predictor.predict(row) as ClassPrediction).label;
      } catch {
        continue; // dòng thiếu giá trị
      }
      const numeric = { ...row, 'Dài cánh (mm)': Number(row['Dài cánh (mm)']), 'Cân nặng (g)': Number(row['Cân nặng (g)']) };
      expect(duDoan(numeric)).toBe(expected);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(100);
  });

  test('cột phân loại viết thành so sánh dễ đọc; lá có chú thích số mẫu', () => {
    const js = treeToCode(file, 'js');
    const py = treeToCode(file, 'python');
    expect(js).toMatch(/x\["Đảo"\] !== "[^"]+"/);
    expect(py).toMatch(/x\["Đảo"\] != "[^"]+"/);
    expect(py).toMatch(/^def du_doan\(x\):$/m);
    expect(js).toMatch(/return "[^"]+"; {2}\/\/ \d+ mẫu Huấn luyện/);
    expect(py).toMatch(/return "[^"]+" {2}# \d+ mẫu Huấn luyện/);
    expect(py).not.toContain('{');
  });

  const LINE_SEPARATOR = String.fromCharCode(0x2028);

  test('tên có ký tự xuống dòng không "thoát" khỏi chú thích thành mã', () => {
    const evil = { ...file, target: 'x\nimport os', classNames: file.classNames.map((c, i) => (i === 0 ? `${c}\n__import__("os")${LINE_SEPARATOR}}` : c)) };
    for (const lang of ['js', 'python'] as const) {
      const lines = treeToCode(evil, lang).split(/\r\n|[\n\r\p{Zl}\p{Zp}]/u);
      expect(lines.some((l) => /^\s*(import os|__import__)/.test(l))).toBe(false);
    }
  });
});
