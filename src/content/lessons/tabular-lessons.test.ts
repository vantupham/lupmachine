import { parseCsv, type ParsedTable } from '@/core/tabular/csv';
import { summarizeColumns } from '@/core/tabular/columns';
import { prepareData, type PreparedData } from '@/core/tabular/prepare';
import { evaluateTabular, trainTabular, treeImportances } from '@/core/tabular/models';
import type { TabularModelSettings } from '@/storage/schemas/tabular';
import { initialConfig } from '@/features/studio/tabular/tabular-config';
import { findTabularSample } from '@/features/studio/tabular/tabular-samples';
import type { WorksheetRecord } from './types';
import { lessonWeather, WEATHER_COLUMNS, WEATHER_DEPTHS } from './lesson-7-weather';

type Table = Extract<WorksheetRecord, { kind: 'table' }>;
const records = lessonWeather.steps.flatMap((s) => s.record ?? []);
const table = (title: RegExp) => records.find((r): r is Table => r.kind === 'table' && title.test(r.title))!;
/** Cách studio hiển thị trên phiếu: 1 chữ số thập phân, dấu phẩy, bỏ ",0". */
const pct = (v: number) => (Math.round(v * 1000) / 10).toLocaleString('vi');

async function load(): Promise<ParsedTable> {
  const parsed = parseCsv(await findTabularSample('thoi-tiet')!.load());
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.table;
}

/** Chạy đúng đường đi của studio Bảng: cấu hình mặc định, có thể đổi các cột dùng và cài đặt mô hình. */
function run(parsed: ParsedTable, features?: (all: readonly string[]) => string[], model?: Partial<TabularModelSettings>) {
  const columns = summarizeColumns(parsed);
  const base = initialConfig(columns, findTabularSample('thoi-tiet')!.defaultTarget)!;
  const config = { ...base, features: features ? features(base.features) : base.features, model: { ...base.model, ...model } };
  const prepared = prepareData(parsed, columns, config);
  if (!prepared.ok) throw new Error(prepared.error.code);
  const trained = trainTabular(prepared.data, config.model);
  const evaluation = evaluateTabular(trained, prepared.data);
  if (evaluation.task !== 'classification') throw new Error('sai loại bài toán');
  return { base, data: prepared.data, trained, evaluation };
}

const importanceOf = (data: PreparedData, importances: readonly number[] | null) =>
  new Map((data.featureNames ?? []).map((name, i) => [name, importances![i]!]));

describe('Bài "Ngày mai có mưa không?": số liệu mẫu khớp mô hình thật', () => {
  test('cài đặt mặc định: cột nhãn, cây quyết định độ sâu 3, kích thước tập, ma trận và điểm', async () => {
    const { base, data, evaluation, trained } = run(await load());
    expect(base).toMatchObject({ target: WEATHER_COLUMNS.target, task: 'classification', model: { kind: 'tree', maxDepth: 3 } });
    expect(data.classNames).toEqual(lessonWeather.classNames);
    const text = JSON.stringify(lessonWeather);
    expect(text).toContain(`${data.train.y.length} ngày`);
    expect(text).toContain(`${data.test.y.length} ngày còn lại`);
    expect(text).toContain(`khoảng ${(Math.round(10000 / data.test.y.length) / 100).toLocaleString('vi')} điểm phần trăm`);
    const confusion = records.find((r) => r.kind === 'confusion');
    expect(confusion && 'answers' in confusion ? confusion.answers : null).toEqual(evaluation.test.confusion);
    const fields = records.find((r): r is Extract<WorksheetRecord, { kind: 'fields' }> => r.kind === 'fields')!;
    expect(fields.answers![0]).toBe(`${pct(evaluation.test.accuracy!)}%`);
    if (trained.kind !== 'tree') throw new Error();
    const root = trained.tree.nodes[0]!.split!;
    expect(data.featureNames![root.feature]).toBe(fields.answers![1]);
    const importance = importanceOf(data, treeImportances(trained));
    expect(Math.round(importance.get(WEATHER_COLUMNS.rainToday)! * 10) * 10).toBe(80); // "khoảng 80% độ quan trọng"
    const ranked = [...importance.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    expect(ranked[1]).toBe(WEATHER_COLUMNS.humidity); // "cột quan trọng thứ hai là độ ẩm"
  });

  test('bảng các nhóm cột: đủ cột, chỉ lượng mưa hôm nay, bỏ lượng mưa hôm nay', async () => {
    const parsed = await load();
    const runs = [
      run(parsed),
      run(parsed, () => [WEATHER_COLUMNS.rainToday]),
      run(parsed, (all) => all.filter((f) => f !== WEATHER_COLUMNS.rainToday)),
    ];
    expect(table(/nhóm cột/).answers).toEqual(runs.map((r) => [pct(r.evaluation.test.accuracy!)]));
    const [all, rainOnly, noRain] = runs.map((r) => r.evaluation.test.accuracy!) as [number, number, number];
    const text = JSON.stringify(lessonWeather);
    expect(text).toContain(`khoảng ${pct(all - rainOnly)} điểm (${Math.round((all - rainOnly) * runs[0]!.data.test.y.length)} ngày`);
    expect(text).toContain(`Khoảng ${pct(rainOnly)}%`);
    expect(text).toContain(`khoảng ${pct(noRain)}%`);
    const noRainRun = runs[2]!;
    const ranked = [...importanceOf(noRainRun.data, treeImportances(noRainRun.trained)).entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    expect(ranked.slice(0, 2)).toEqual([WEATHER_COLUMNS.humidity, WEATHER_COLUMNS.cloud]);
  });

  test('bảng độ sâu: điểm Huấn luyện và Kiểm tra; cây 8 tầng quá khớp', async () => {
    const parsed = await load();
    const runs = WEATHER_DEPTHS.map((d) => run(parsed, undefined, { maxDepth: Number(d) }).evaluation);
    expect(table(/Độ sâu/).answers).toEqual(runs.map((e) => [pct(e.train.accuracy!), pct(e.test.accuracy!)]));
    const [, d5, d8] = runs;
    expect(d8!.test.accuracy!).toBeLessThan(d5!.test.accuracy!);
    const text = JSON.stringify(lessonWeather);
    expect(text).toContain(`đúng tới ${Math.round(d8!.train.accuracy! * 100)}%`);
    expect(text).toContain(`chỉ khoảng ${Math.round(d8!.test.accuracy! * 100)}%`);
    expect(text).toContain(`(khoảng ${Math.round(d5!.test.accuracy! * 100)}%)`);
  });
});
