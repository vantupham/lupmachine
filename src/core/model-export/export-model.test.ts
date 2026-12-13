import topicsCsv from '@/content/text/chu-de.csv?raw';
import canteenCsv from '@/content/text/can-tin.csv?raw';
import irisCsv from '@/content/tabular/iris.csv?raw';
import penguinsCsv from '@/content/tabular/penguins.csv?raw';
import { parseCsv, type ParsedTable } from '@/core/tabular/csv';
import { summarizeColumns } from '@/core/tabular/columns';
import { prepareData, type PreparedData, type PrepareOptions } from '@/core/tabular/prepare';
import { DEFAULT_MODEL_SETTINGS, MODELS_BY_TASK, predictRow, trainTabular } from '@/core/tabular/models';
import { encodeText, predictProbaText, prepareText, trainText, type TextData } from '@/core/text/text-model';
import type { TabularModelKind } from '@/storage/schemas/tabular';
import { containsTrainingData, exportTabularModel, exportTextModel } from './export-model';
import { createTabularPredictor, createTextPredictor, type ClassPrediction, type TabularInput, type ValuePrediction } from './predict';
import { parseModelFile, type ModelFile, type TabularModelFile, type TextModelFile } from './schema';

const META = { project: 'Thử nghiệm', appVersion: '0.1.0', createdAt: '2026-12-13T00:00:00.000Z' };
const TOLERANCE = 1e-12;

function table(csv: string): ParsedTable {
  const r = parseCsv(csv);
  if (!r.ok) throw new Error(r.error);
  return r.table;
}

function textData(csv: string, maxN: number): TextData {
  const r = prepareText(
    table(csv).rows.map(([label, text]) => ({ label: label!, text: text! })),
    { testRatio: 0.25, seed: 3, maxN },
  );
  if (!r.ok) throw new Error(r.error.code);
  return r.data;
}

function tabularData(csv: string, options: Omit<PrepareOptions, 'testRatio' | 'seed'>): { data: PreparedData; rows: TabularInput[] } {
  const t = table(csv);
  const r = prepareData(t, summarizeColumns(t), { ...options, testRatio: 0.2, seed: 3 });
  if (!r.ok) throw new Error(r.error.code);
  const rows = t.rows.map((cells) => Object.fromEntries(t.headers.map((h, i) => [h, cells[i] as string])));
  return { data: r.data, rows };
}

/** Qua JSON thật (như khi ghi ra tệp rồi đọc lại) và qua bước kiểm tra lược đồ. */
function roundTrip<T extends ModelFile>(file: T): T {
  const parsed = parseModelFile(JSON.parse(JSON.stringify(file)));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.model as T;
}

const topics = textData(topicsCsv, 1);
const canteen = textData(canteenCsv, 2);

describe('xuất mô hình văn bản', () => {
  test.each([
    ['naive-bayes', topics],
    ['logistic', topics],
    ['naive-bayes', canteen],
    ['logistic', canteen],
  ] as const)('%s: dự đoán từ tệp trùng khớp Studio trên mọi câu', (kind, data) => {
    const trained = trainText(data, { kind, alpha: 0.5, c: 10 });
    const file = roundTrip(exportTextModel(data, trained, META));
    const predictor = createTextPredictor(file);
    for (const text of [...data.train.texts, ...data.test.texts, 'câu hoàn toàn lạ xyz', '']) {
      const expected = predictProbaText(trained, encodeText(data, text));
      const got = predictor.predict(text);
      got.probabilities.forEach((p, k) => expect(Math.abs(p - (expected[k] as number))).toBeLessThan(TOLERANCE));
      expect(got.index).toBe(expected.indexOf(Math.max(...expected)));
      expect(got.label).toBe(data.classNames[got.index]);
    }
  });

  test('ghi thông tin dự án, tên không dấu và độ chính xác', () => {
    const file = exportTextModel(topics, trainText(topics, { kind: 'naive-bayes', alpha: 1, c: 1 }), META);
    expect(file.project).toBe('Thử nghiệm');
    expect(file.classSlugs).toEqual(['am_thuc', 'the_thao', 'thoi_tiet']);
    expect(file.metrics.metric).toBe('accuracy');
    expect(file.metrics.test).toBeGreaterThan(0.5);
    expect(file.idf).toBeNull();
    expect(JSON.stringify(file)).not.toContain(topics.train.texts[0]);
  });

  test('báo lỗi rõ khi đầu vào không phải chuỗi', () => {
    const predictor = createTextPredictor(exportTextModel(topics, trainText(topics, { kind: 'naive-bayes', alpha: 1, c: 1 }), META));
    expect(() => predictor.predict(42 as unknown as string)).toThrow('Cần một câu');
  });
});

const iris = tabularData(irisCsv, {
  target: 'Loài',
  features: ['Dài đài hoa (cm)', 'Rộng đài hoa (cm)', 'Dài cánh hoa (cm)', 'Rộng cánh hoa (cm)'],
  task: 'classification',
});
const penguins = tabularData(penguinsCsv, { target: 'Loài', features: ['Dài cánh (mm)', 'Đảo', 'Cân nặng (g)'], task: 'classification' });
const mass = tabularData(penguinsCsv, { target: 'Cân nặng (g)', features: ['Dài cánh (mm)', 'Loài'], task: 'regression' });

function expectSameAsStudio(source: { data: PreparedData; rows: TabularInput[] }, kind: TabularModelKind): TabularModelFile {
  const { data, rows } = source;
  const trained = trainTabular(data, { ...DEFAULT_MODEL_SETTINGS, kind });
  const file = roundTrip(exportTabularModel(data, trained, META));
  const predictor = createTabularPredictor(file);
  const split = [data.train, data.test];
  for (const s of split) {
    s.rowNumbers.forEach((rowNumber, i) => {
      const expected = predictRow(trained, { raw: s.raw[i] as number[], scaled: s.scaled[i] as number[] });
      const got = predictor.predict(rows[rowNumber - 1] as TabularInput);
      if (data.task === 'regression') {
        expect(Math.abs((got as ValuePrediction).value - expected.value)).toBeLessThan(1e-9);
      } else {
        expect((got as ClassPrediction).index).toBe(expected.value);
        (got as ClassPrediction).probabilities.forEach((p, k) => expect(Math.abs(p - (expected.proba?.[k] as number))).toBeLessThan(TOLERANCE));
      }
    });
  }
  return file;
}

describe('xuất mô hình bảng số', () => {
  test.each(MODELS_BY_TASK.classification)('%s (Iris, cột số): trùng khớp Studio trên mọi dòng', (kind) => {
    expectSameAsStudio(iris, kind);
  });

  test.each(MODELS_BY_TASK.classification)('%s (chim cánh cụt, có cột phân loại): trùng khớp Studio', (kind) => {
    expectSameAsStudio(penguins, kind);
  });

  test.each(MODELS_BY_TASK.regression)('%s (hồi quy cân nặng): trùng khớp Studio', (kind) => {
    const file = expectSameAsStudio(mass, kind);
    expect(file.classNames).toEqual([]);
    expect(file.metrics.metric).toBe('r2');
  });

  test('chỉ k-NN mang theo dữ liệu Huấn luyện', () => {
    const kinds = { tree: false, logistic: false, knn: true, linear: false, 'knn-regression': true } as const;
    for (const [kind, expected] of Object.entries(kinds)) {
      const source = kind === 'linear' || kind === 'knn-regression' ? mass : iris;
      const file = exportTabularModel(source.data, trainTabular(source.data, { ...DEFAULT_MODEL_SETTINGS, kind: kind as TabularModelKind }), META);
      expect(containsTrainingData(file)).toBe(expected);
    }
  });

  test('nhận số thật lẫn chuỗi có dấu phẩy thập phân; báo đúng cột thiếu hoặc sai', () => {
    const file = exportTabularModel(iris.data, trainTabular(iris.data, { ...DEFAULT_MODEL_SETTINGS, kind: 'logistic' }), META);
    const predictor = createTabularPredictor(file);
    const row = { 'Dài đài hoa (cm)': 5.1, 'Rộng đài hoa (cm)': '3,5', 'Dài cánh hoa (cm)': 1.4, 'Rộng cánh hoa (cm)': 0.2 };
    expect((predictor.predict(row) as ClassPrediction).label).toBe('setosa');
    const missing = Object.fromEntries(Object.entries(row).filter(([name]) => name !== 'Dài cánh hoa (cm)'));
    expect(() => predictor.predict(missing)).toThrow('Thiếu giá trị ở cột "Dài cánh hoa (cm)"');
    expect(() => predictor.predict({ ...row, 'Rộng đài hoa (cm)': 'rộng' })).toThrow('Cột "Rộng đài hoa (cm)" cần một con số');
    expect(() => predictor.predict({ ...row, 'Rộng đài hoa (cm)': Number.NaN })).toThrow('Thiếu giá trị');
  });
});

describe('parseModelFile', () => {
  const text = (): TextModelFile => JSON.parse(JSON.stringify(exportTextModel(topics, trainText(topics, { kind: 'logistic', alpha: 1, c: 1 }), META)));
  const tree = (): TabularModelFile => JSON.parse(JSON.stringify(exportTabularModel(iris.data, trainTabular(iris.data, { ...DEFAULT_MODEL_SETTINGS, kind: 'tree' }), META)));

  test('từ chối tệp không phải của LUP hoặc phiên bản lạ', () => {
    expect(parseModelFile({ hello: 1 })).toEqual({ ok: false, error: 'Đây không phải tệp mô hình LUP Machine' });
    expect(parseModelFile(null).ok).toBe(false);
    const r = parseModelFile({ ...text(), formatVersion: 2 });
    expect(r.ok === false && r.error).toContain('phiên bản 2');
  });

  test('từ chối trường lạ và số không hữu hạn', () => {
    expect(parseModelFile({ ...text(), extra: 1 }).ok).toBe(false);
    const f = text();
    (f.model as { intercepts: unknown[] }).intercepts[0] = null;
    expect(parseModelFile(f).ok).toBe(false);
  });

  test('từ chối kích thước mảng không khớp', () => {
    const f = text();
    f.vocabulary.push('từ thừa');
    const r = parseModelFile(f);
    expect(r.ok === false && r.error).toContain('idf');

    const g = text();
    g.classSlugs.pop();
    expect(parseModelFile(g).ok).toBe(false);
  });

  test('từ chối cây có nhánh trỏ ngược (có thể lặp vô hạn) hoặc đặc trưng không tồn tại', () => {
    const f = tree();
    const model = f.model as Extract<TabularModelFile['model'], { type: 'tree' }>;
    const node = model.nodes.find((n) => n.split !== null)!;
    node.split!.left = 0;
    expect(parseModelFile(f).ok).toBe(false);

    const g = tree();
    (g.model as typeof model).nodes[0]!.split!.feature = 99;
    expect(parseModelFile(g).ok).toBe(false);
  });

  test('từ chối mô hình không hợp với loại bài toán', () => {
    const f = tree();
    expect(parseModelFile({ ...f, task: 'regression', classNames: [], classSlugs: [] }).ok).toBe(false);
  });

  test('từ chối ký tự điều khiển (xuống dòng) trong tên lớp, tên cột, tên dự án', () => {
    for (const evil of ['a\nb', 'a\rb', String.fromCharCode(97, 0x2028, 98), 'a\u0085b']) {
      const f = tree();
      f.classNames[0] = evil;
      expect(parseModelFile(f).ok).toBe(false);
      const g = tree();
      g.target = evil;
      expect(parseModelFile(g).ok).toBe(false);
      expect(parseModelFile({ ...tree(), project: evil }).ok).toBe(false);
    }
  });

  test('từ chối cây có nút dùng chung, số mẫu không khớp hoặc độ sâu sai', () => {
    type TreeModel = Extract<TabularModelFile['model'], { type: 'tree' }>;
    const shared = tree();
    const nodes = (shared.model as TreeModel).nodes;
    const parent = nodes.find((n) => n.split !== null)!;
    parent.split!.right = parent.split!.left;
    expect(parseModelFile(shared).ok).toBe(false);

    const counts = tree();
    (counts.model as TreeModel).nodes[0]!.counts[0]! += 1;
    expect(parseModelFile(counts).ok).toBe(false);

    const depth = tree();
    const child = (depth.model as TreeModel).nodes[1]!;
    child.depth += 1;
    expect(parseModelFile(depth).ok).toBe(false);
  });

  test('từ chối tên lớp, tên cột hoặc từ vựng trùng nhau', () => {
    const f = tree();
    f.classNames[1] = f.classNames[0]!;
    expect(parseModelFile(f).ok).toBe(false);
    const g = tree();
    g.columns[1] = { ...g.columns[1]!, name: g.columns[0]!.name };
    expect(parseModelFile(g).ok).toBe(false);
    const h = text();
    h.vocabulary[1] = h.vocabulary[0]!;
    expect(parseModelFile(h).ok).toBe(false);
  });
});

describe('số quá lớn', () => {
  test('trọng số khổng lồ hoặc đầu vào tràn số: báo lỗi rõ thay vì trả nhãn rỗng', () => {
    const f = JSON.parse(JSON.stringify(exportTabularModel(iris.data, trainTabular(iris.data, { ...DEFAULT_MODEL_SETTINGS, kind: 'logistic' }), META))) as TabularModelFile;
    const model = f.model as Extract<TabularModelFile['model'], { type: 'logistic' }>;
    model.weights[0]![0] = 1e308;
    model.weights[1]![0] = -1e308;
    const predictor = createTabularPredictor(roundTrip(f));
    const row = { 'Dài đài hoa (cm)': 1e300, 'Rộng đài hoa (cm)': 3.5, 'Dài cánh hoa (cm)': 1.4, 'Rộng cánh hoa (cm)': 0.2 };
    expect(() => predictor.predict(row)).toThrow('số tràn');
    const linear = createTabularPredictor(exportTabularModel(mass.data, trainTabular(mass.data, { ...DEFAULT_MODEL_SETTINGS, kind: 'linear' }), META));
    expect(() => linear.predict({ 'Dài cánh (mm)': '1e308', Loài: 'Adelie' })).toThrow('số tràn');
  });

  test('xuất báo lỗi rõ khi tên cột quá dài (không tạo ra tệp không đọc lại được)', () => {
    const long = 'Một tên cột dài hơn sáu mươi ký tự để thử giới hạn của tệp mô hình LUP';
    const data: PreparedData = { ...iris.data, encoders: iris.data.encoders.map((e, i) => (i === 0 ? { ...e, name: long } : e)) };
    expect(() => exportTabularModel(data, trainTabular(data, { ...DEFAULT_MODEL_SETTINGS, kind: 'tree' }), META)).toThrow('Không xuất được mô hình');
  });
});
