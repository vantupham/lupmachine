import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_JOINT, poseVectorSteps, type PoseVectorSteps as Steps } from '@/core/represent-steps/pose-steps';
import { MIN_KEYPOINT_SCORE, unpackKeypoints, type PoseKind } from '@/core/pose/features';
import { SelectField } from '@/features/playground/controls';
import { formatReadable } from '@/features/studio/vector/format';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { VectorStepper, type VectorStage } from '@/features/studio/vector/VectorStepper';
import { VectorWalkthrough } from '@/features/studio/vector/VectorWalkthrough';
import type { ClassRecord, PoseSampleRecord } from '@/storage/db';
import { normalizedView } from './normalized-view';
import { Skeleton } from './Skeleton';

interface PoseVectorStepsProps {
  readonly kind: PoseKind;
  readonly classes: readonly ClassRecord[];
  readonly poses: readonly PoseSampleRecord[];
}

interface StageProps {
  readonly steps: Steps;
  readonly sample: PoseSampleRecord;
  readonly joint: number;
}

function useFmt() {
  const { i18n } = useTranslation();
  return (v: number, digits = 2) => formatReadable(v, i18n.language, digits);
}

/** Vòng đánh dấu khớp đang theo dấu (vẽ dưới khung xương). */
function JointRing({ x, y, r }: { readonly x: number; readonly y: number; readonly r: number }) {
  return <circle cx={x} cy={y} r={r} fill="none" stroke="var(--color-warning)" strokeWidth={r / 3.5} data-testid="joint-ring" />;
}

/** Một tư thế đi qua 5 chặng: tọa độ pixel → tâm và thước → tính một khớp → khớp mờ → duỗi thành vector. */
export function PoseVectorSteps({ kind, classes, poses }: PoseVectorStepsProps) {
  const { t } = useTranslation();
  const options = poses.map((p) => {
    const cls = classes.find((c) => c.id === p.classId);
    return { value: p.id, label: `${cls?.name ?? '?'} #${poses.filter((q) => q.classId === p.classId).indexOf(p) + 1}` };
  });
  const [poseId, setPoseId] = useState(options[0]?.value ?? '');
  const [joint, setJoint] = useState(DEFAULT_JOINT[kind]);
  const sample = poses.find((p) => p.id === poseId) ?? poses[0];
  const steps = useMemo(() => (sample ? poseVectorSteps(kind, unpackKeypoints(sample.keypoints)) : null), [kind, sample]);
  if (!sample) return null;

  const pickers = (
    <div className="flex flex-wrap gap-4">
      <div className="w-56"><SelectField label={t('pose.inspector.sample')} value={sample.id} options={options} onChange={setPoseId} /></div>
      {steps && (
        <div className="w-56">
          <SelectField
            label={t('vectorSteps.pose.jointPick')}
            value={String(joint)}
            options={steps.joints.map((j) => ({ value: String(j.index), label: t(`pose.joints.${j.name}`) }))}
            onChange={(v) => setJoint(Number(v))}
          />
        </div>
      )}
    </div>
  );
  if (!steps) {
    return (
      <VectorWalkthrough lead={t('vectorSteps.pose.lead')}>
        {pickers}
        <p role="alert" className="text-sm text-warning">{t(`pose.inspector.cannotNormalize.${kind}`)}</p>
      </VectorWalkthrough>
    );
  }

  const props: StageProps = { steps, sample, joint: Math.min(joint, steps.joints.length - 1) };
  const stages: VectorStage[] = [
    { key: 'raw', title: t('vectorSteps.pose.rawTitle'), body: <RawStage {...props} /> },
    { key: 'ruler', title: t('vectorSteps.pose.rulerTitle'), body: <RulerStage {...props} /> },
    { key: 'joint', title: t('vectorSteps.pose.jointTitle'), body: <JointStage {...props} /> },
    { key: 'blurred', title: t('vectorSteps.pose.blurredTitle'), body: <BlurredStage {...props} /> },
    { key: 'flatten', title: t('vectorSteps.pose.flattenTitle'), body: <FlattenStage {...props} /> },
  ];
  return (
    <VectorWalkthrough lead={t('vectorSteps.pose.lead')}>
      {pickers}
      <VectorStepper label={t('vectorSteps.title')} stages={stages} />
    </VectorWalkthrough>
  );
}

function RawSkeleton({ steps, sample, joint, withRuler = false }: StageProps & { readonly withRuler?: boolean }) {
  const { t } = useTranslation();
  const unit = Math.max(sample.width, sample.height) / 100;
  const j = steps.joints[joint]!;
  const { from, to } = steps.ruler;
  return (
    <div className="max-w-xs">
      <Skeleton kind={steps.kind} keypoints={steps.joints} width={sample.width} height={sample.height} label={t('pose.inspector.rawLabel')} testId="pose-step-raw">
        {withRuler ? (
          <g data-testid="pose-ruler">
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--color-warning)" strokeWidth={unit * 1.2} />
            <circle cx={from.x} cy={from.y} r={unit * 2.4} fill="none" stroke="var(--color-warning)" strokeWidth={unit * 0.8} />
          </g>
        ) : (
          <JointRing x={j.x} y={j.y} r={unit * 3.5} />
        )}
      </Skeleton>
    </div>
  );
}

function RawStage(props: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const j = props.steps.joints[props.joint]!;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.pose.rawBody')}</p>
      <div className="flex flex-wrap items-start gap-4">
        <RawSkeleton {...props} />
        <p className="font-mono text-sm" data-testid="pose-raw-xy">
          {t(`pose.joints.${j.name}`)}: x = {fmt(j.x, 0)} px, y = {fmt(j.y, 0)} px
        </p>
      </div>
      <p className="text-xs text-muted">{t('vectorSteps.pose.rawNote', { w: props.sample.width, h: props.sample.height })}</p>
    </>
  );
}

function RulerStage(props: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const { cx, cy, scale } = props.steps.frame;
  return (
    <>
      <p className="text-sm">{t(`vectorSteps.pose.rulerBody.${props.steps.kind}`)}</p>
      <div className="flex flex-wrap items-start gap-4">
        <RawSkeleton {...props} withRuler />
        <p className="font-mono text-sm" data-testid="pose-frame">
          {t('vectorSteps.pose.frameValues', { cx: fmt(cx, 2), cy: fmt(cy, 2), scale: fmt(scale, 2) })}
        </p>
      </div>
      <p className="text-xs text-muted">{t('vectorSteps.pose.rulerNote')}</p>
    </>
  );
}

function NormalizedSkeleton({ steps, active }: { readonly steps: Steps; readonly active: number | null }) {
  const { t } = useTranslation();
  const view = normalizedView(steps.kind);
  const points = steps.joints.map((j) => ({ x: view.toX(j.nx), y: view.toY(j.ny), score: j.score }));
  // khớp mờ nằm ở (0, 0) chỉ vì bị đặt về 0: không khoanh tròn tâm để khỏi hiểu nhầm là khớp ở hông
  const ring = active === null || !steps.joints[active]?.visible ? null : points[active];
  return (
    <div className="w-full max-w-60">
      <Skeleton kind={steps.kind} keypoints={points} width={view.width} height={view.height} label={t('pose.inspector.normLabel')} testId="pose-step-normalized">
        <line x1={view.toX(0)} x2={view.toX(0)} y1={0} y2={view.height} className="stroke-rule" />
        <line x1={0} x2={view.width} y1={view.toY(0)} y2={view.toY(0)} className="stroke-rule" />
        {ring && <JointRing x={ring.x} y={ring.y} r={14} />}
      </Skeleton>
    </div>
  );
}

function JointStage({ steps, joint }: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const j = steps.joints[joint]!;
  const { cx, cy, scale } = steps.frame;
  return (
    <>
      <p className="text-sm">{t('vectorSteps.pose.jointBody', { joint: t(`pose.joints.${j.name}`) })}</p>
      <div className="flex flex-wrap items-start gap-4">
        <NormalizedSkeleton steps={steps} active={joint} />
        {j.visible ? (
          <div className="space-y-1 font-mono text-sm" data-testid="pose-joint-formula">
            <p>x′ = ({fmt(j.x, 2)} − {fmt(cx, 2)}) ÷ {fmt(scale, 2)} = {fmt(j.nx, 3)}  →  {t('vectorSteps.cell', { n: 2 * joint + 1 })}</p>
            <p>y′ = ({fmt(j.y, 2)} − {fmt(cy, 2)}) ÷ {fmt(scale, 2)} = {fmt(j.ny, 3)}  →  {t('vectorSteps.cell', { n: 2 * joint + 2 })}</p>
          </div>
        ) : (
          <p className="text-sm text-warning" data-testid="pose-joint-formula">{t('vectorSteps.pose.jointBlurred', { score: fmt(j.score) })}</p>
        )}
      </div>
      <p className="text-xs text-muted">{t('vectorSteps.pose.jointNote')}</p>
    </>
  );
}

function BlurredStage({ steps }: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const blurred = steps.joints.filter((j) => !j.visible);
  return (
    <>
      <p className="text-sm">{t('vectorSteps.pose.blurredBody', { min: MIN_KEYPOINT_SCORE })}</p>
      {blurred.length === 0 ? (
        <p className="text-sm text-accent" data-testid="pose-blurred">{t('vectorSteps.pose.noneBlurred')}</p>
      ) : (
        <ul className="space-y-0.5 font-mono text-sm" data-testid="pose-blurred">
          {blurred.map((j) => (
            <li key={j.index}>
              {t(`pose.joints.${j.name}`)} ({fmt(j.score)}) → {t('vectorSteps.cell', { n: 2 * j.index + 1 })} = 0, {t('vectorSteps.cell', { n: 2 * j.index + 2 })} = 0
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">{t('vectorSteps.pose.blurredNote')}</p>
    </>
  );
}

function FlattenStage({ steps }: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [active, setActive] = useState<number | null>(null);
  const [flight, setFlight] = useState(0);
  const cells = steps.cells.map((c, i) => ({ ...c, label: `${t(`pose.joints.${steps.joints[c.source ?? 0]!.name}`)} ${i % 2 === 0 ? 'x' : 'y'}` }));
  const cell = active === null ? undefined : cells[active];
  return (
    <>
      <p className="text-sm">{t('vectorSteps.pose.flattenBody', { joints: steps.joints.length, n: cells.length })}</p>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <VectorCells key={flight} fly label={t('vectorSteps.pose.vectorLabel', { n: cells.length })} cells={cells} activeIndex={active} onActive={setActive} />
          <p className="min-h-5 text-sm" aria-live="polite" data-testid="pose-cell-source">
            {cell ? t('vectorSteps.pose.cellFrom', { n: (active ?? 0) + 1, value: fmt(cell.value, 3), label: cell.label }) : t('vectorSteps.hoverHint')}
          </p>
          <button type="button" className="btn text-sm" onClick={() => setFlight((f) => f + 1)}>{t('vectorSteps.replay')}</button>
        </div>
        <NormalizedSkeleton steps={steps} active={cell?.source ?? null} />
      </div>
    </>
  );
}
