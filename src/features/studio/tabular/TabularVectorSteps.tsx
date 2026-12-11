import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tabularRows, tabularVectorSteps, type TabularPiece, type TabularSplit, type TabularVectorSteps as Steps } from '@/core/represent-steps/tabular-steps';
import type { PreparedData } from '@/core/tabular/prepare';
import { SelectField } from '@/features/playground/controls';
import { Plot2d } from '@/features/playground/Plot2d';
import { formatReadable } from '@/features/studio/vector/format';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { VectorStepper, type VectorStage } from '@/features/studio/vector/VectorStepper';
import { VectorWalkthrough } from '@/features/studio/vector/VectorWalkthrough';
import { NumberLine } from './NumberLine';

/** Miền vẽ của chặng "thành một điểm" (đơn vị độ lệch chuẩn), giống bản đồ hai cột. */
const POINT_DOMAIN = 3.5;
const clamp = (v: number) => Math.max(-POINT_DOMAIN * 0.98, Math.min(POINT_DOMAIN * 0.98, v));

type NumericPiece = Extract<TabularPiece, { kind: 'numeric' }>;
type CategoricalPiece = Extract<TabularPiece, { kind: 'categorical' }>;

function useFmt() {
  const { i18n } = useTranslation();
  return (v: number, digits = 2) => formatReadable(v, i18n.language, digits);
}

/** Dòng chọn được ghi theo tập và số dòng gốc, để vẫn đúng dòng khi dữ liệu được chuẩn bị lại. */
const rowKeyOf = (split: TabularSplit, rowNumber: number) => `${split}:${rowNumber}`;

function stepsForKey(data: PreparedData, key: string): Steps | null {
  const [split, row] = key.split(':');
  const s: TabularSplit = split === 'test' ? 'test' : 'train';
  const index = data[s].rowNumbers.indexOf(Number(row));
  return (index >= 0 ? tabularVectorSteps(data, s, index) : null) ?? tabularVectorSteps(data, 'train', 0);
}

/** Một dòng của bảng đi qua 5 chặng: dòng gốc → cột số → cột chữ → ghép vector → thành một điểm. */
export function TabularVectorSteps({ data }: { readonly data: PreparedData }) {
  const { t } = useTranslation();
  const rows = useMemo(() => tabularRows(data), [data]);
  const [rowKey, setRowKey] = useState('');
  const steps = useMemo(() => stepsForKey(data, rowKey), [data, rowKey]);
  if (!steps) return null;

  const stages: VectorStage[] = [
    { key: 'row', title: t('vectorSteps.tabular.rowTitle'), body: <RowStage data={data} steps={steps} /> },
    { key: 'numeric', title: t('vectorSteps.tabular.numericTitle'), body: <NumericStage pieces={steps.pieces.filter((p): p is NumericPiece => p.kind === 'numeric')} /> },
    { key: 'categorical', title: t('vectorSteps.tabular.categoricalTitle'), body: <CategoricalStage pieces={steps.pieces.filter((p): p is CategoricalPiece => p.kind === 'categorical')} /> },
    { key: 'assemble', title: t('vectorSteps.tabular.assembleTitle'), body: <AssembleStage data={data} steps={steps} /> },
    { key: 'point', title: t('vectorSteps.tabular.pointTitle'), body: <PointStage data={data} steps={steps} /> },
  ];

  return (
    <VectorWalkthrough lead={t('vectorSteps.tabular.lead')}>
      <div className="w-64">
        <SelectField
          label={t('vectorSteps.tabular.rowPick')}
          value={rowKeyOf(steps.split, steps.rowNumber)}
          options={rows.map((r) => ({ value: rowKeyOf(r.split, r.rowNumber), label: t('vectorSteps.tabular.rowOption', { row: r.rowNumber, split: t(`project.class.${r.split}`) }) }))}
          onChange={setRowKey}
        />
      </div>
      <VectorStepper label={t('vectorSteps.title')} stages={stages} />
    </VectorWalkthrough>
  );
}

function targetText(data: PreparedData, steps: Steps): string {
  const index = data[steps.split].rowNumbers.indexOf(steps.rowNumber);
  const y = data[steps.split].y[index] as number;
  return data.task === 'classification' ? (data.classNames[y] ?? String(y)) : String(y);
}

function RowStage({ data, steps }: { readonly data: PreparedData; readonly steps: Steps }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  return (
    <>
      <p className="text-sm">{t('vectorSteps.tabular.rowBody')}</p>
      <table className="text-sm">
        <caption className="sr-only">{t('vectorSteps.tabular.rowCaption', { row: steps.rowNumber })}</caption>
        <tbody>
          {steps.pieces.map((p) => (
            <tr key={p.name} className="border-t border-rule">
              <th scope="row" className="py-1 pr-4 text-left font-medium">{p.name}</th>
              <td className="py-1 font-mono">{p.kind === 'numeric' ? fmt(p.original, 3) : (p.original ?? '—')}</td>
            </tr>
          ))}
          <tr className="border-t border-rule text-muted">
            <th scope="row" className="py-1 pr-4 text-left font-medium">{data.target}</th>
            <td className="py-1 font-mono">{targetText(data, steps)}</td>
          </tr>
        </tbody>
      </table>
      <p className="text-xs text-muted">{t('vectorSteps.tabular.targetNote', { target: data.target })}</p>
    </>
  );
}

function NumericStage({ pieces }: { readonly pieces: readonly NumericPiece[] }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [chosen, setChosen] = useState(0);
  const piece = pieces[Math.min(chosen, pieces.length - 1)];
  if (!piece) return <p className="text-sm text-muted">{t('vectorSteps.tabular.noNumeric')}</p>;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.tabular.numericBody')}</p>
      {pieces.length > 1 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label={t('vectorSteps.tabular.columnPick')}>
          {pieces.map((p, i) => (
            <button key={p.name} type="button" aria-pressed={p === piece} onClick={() => setChosen(i)} className={`rounded border px-2 py-0.5 text-xs ${p === piece ? 'border-primary bg-primary text-paper' : 'border-rule'}`}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      <NumberLine original={piece.original} mean={piece.mean} std={piece.std} label={t('vectorSteps.tabular.lineLabel', { column: piece.name })} />
      <p className="font-mono text-sm" data-testid="z-formula">
        {t('vectorSteps.tabular.zFormula', { x: fmt(piece.original, 3), mean: fmt(piece.mean), std: fmt(piece.std), z: fmt(piece.z, 3), n: piece.start + 1 })}
      </p>
      <p className="text-xs text-muted">{t('vectorSteps.tabular.zNote')}</p>
    </>
  );
}

function CategoricalStage({ pieces }: { readonly pieces: readonly CategoricalPiece[] }) {
  const { t } = useTranslation();
  if (pieces.length === 0) return <p className="text-sm text-muted">{t('vectorSteps.tabular.noCategorical')}</p>;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.tabular.categoricalBody')}</p>
      {pieces.map((p) => (
        <div key={p.name} className="space-y-1">
          <p className="text-sm">
            <span className="font-medium">{p.name}</span> = <span className="font-mono">{p.original ?? '—'}</span>
          </p>
          <VectorCells
            label={t('vectorSteps.tabular.oneHotLabel', { column: p.name })}
            firstIndex={p.start}
            digits={0}
            cells={p.bits.map((value, k) => ({ value, label: p.categories[k] ?? '' }))}
          />
        </div>
      ))}
      <p className="text-xs text-muted">{t('vectorSteps.tabular.oneHotNote')}</p>
    </>
  );
}

function AssembleStage({ data, steps }: { readonly data: PreparedData; readonly steps: Steps }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [active, setActive] = useState<number | null>(null);
  const [flight, setFlight] = useState(0);
  const cell = active === null ? undefined : steps.cells[active];
  const source = cell?.source === undefined ? undefined : data.encoders[cell.source]?.name;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.tabular.assembleBody', { n: steps.cells.length })}</p>
      <VectorCells
        key={flight}
        fly
        label={t('vectorSteps.tabular.vectorLabel', { row: steps.rowNumber, n: steps.cells.length })}
        cells={steps.cells}
        activeIndex={active}
        onActive={setActive}
      />
      <p className="min-h-5 text-sm" aria-live="polite" data-testid="cell-source">
        {cell && source !== undefined
          ? t('vectorSteps.cellFrom', { n: (active ?? 0) + 1, value: fmt(cell.value, 3), source })
          : t('vectorSteps.hoverHint')}
      </p>
      <button type="button" className="btn text-sm" onClick={() => setFlight((f) => f + 1)}>{t('vectorSteps.replay')}</button>
    </>
  );
}

/** Vòng tròn quanh điểm của dòng đang xem và hai đường gióng về hai trục. */
function PointGuide({ x, y, originX, originY }: { readonly x: number; readonly y: number; readonly originX: number; readonly originY: number }) {
  return (
    <g aria-hidden="true" data-testid="point-guide" className="text-ink">
      <line x1={x} y1={y} x2={x} y2={originY} stroke="currentColor" strokeDasharray="4 3" />
      <line x1={x} y1={y} x2={originX} y2={y} stroke="currentColor" strokeDasharray="4 3" />
      <circle cx={x} cy={y} r={14} fill="none" stroke="currentColor" strokeWidth={2.5} />
    </g>
  );
}

function PointStage({ data, steps }: { readonly data: PreparedData; readonly steps: Steps }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const numeric = steps.pieces.filter((p): p is NumericPiece => p.kind === 'numeric');
  const [a, b] = numeric;
  if (!a || !b) return <p className="text-sm text-muted">{t('vectorSteps.tabular.needTwoNumeric')}</p>;
  const all = [...data.train.scaled, ...data.test.scaled];
  const labels = [...data.train.y, ...data.test.y];
  const own = steps.split === 'train' ? data.train.rowNumbers.indexOf(steps.rowNumber) : data.train.scaled.length + data.test.rowNumbers.indexOf(steps.rowNumber);
  return (
    <>
      <p className="text-sm">{t('vectorSteps.tabular.pointBody', { a: a.name, b: b.name, na: a.start + 1, nb: b.start + 1 })}</p>
      <div className="max-w-sm">
        <Plot2d
          label={t('vectorSteps.tabular.pointPlot', { a: a.name, b: b.name })}
          domain={POINT_DOMAIN}
          points={all.map((v, i) => ({
            x: clamp(v[a.start] as number),
            y: clamp(v[b.start] as number),
            label: data.task === 'classification' ? (labels[i] as number) : 0,
            highlight: i === own,
          }))}
          overlay={(s) => <PointGuide x={s.sx(clamp(a.z))} y={s.sy(clamp(b.z))} originX={s.sx(0)} originY={s.sy(0)} />}
        />
      </div>
      <p className="font-mono text-sm" data-testid="point-coords">({fmt(a.z)}, {fmt(b.z)})</p>
      <p className="text-xs text-muted">{t('vectorSteps.tabular.pointNote', { n: steps.cells.length })}</p>
    </>
  );
}
