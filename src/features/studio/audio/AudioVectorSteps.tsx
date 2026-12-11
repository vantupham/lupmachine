import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AUDIO, FRAME_COUNT, logMelSpectrogram } from '@/core/audio/features';
import { audioFrameSteps, audioVectorBase, type AudioFrameSteps as Steps, type AudioVectorBase } from '@/core/represent-steps/audio-steps';
import { RangeField, SelectField } from '@/features/playground/controls';
import { formatReadable } from '@/features/studio/vector/format';
import { VectorCells } from '@/features/studio/vector/VectorCells';
import { VectorStepper, type VectorStage } from '@/features/studio/vector/VectorStepper';
import { VectorWalkthrough } from '@/features/studio/vector/VectorWalkthrough';
import type { AudioClipRecord, ClassRecord } from '@/storage/db';
import { FeatureGrid, SpectrogramHeat, SpectrumLine, Waveform } from './viz';

/** Dải mel mặc định để theo dấu ở chặng gộp (khoảng 500 Hz, giọng nói rõ). */
const DEFAULT_BAND = 10;
/** Số giá trị đầu đem ra viết thành phép cộng trước dấu "…". */
const SUM_HEAD = 3;

interface AudioVectorStepsProps {
  readonly classes: readonly ClassRecord[];
  readonly clips: readonly AudioClipRecord[];
}

interface StageProps {
  readonly steps: Steps;
  readonly base: AudioVectorBase;
  readonly clip: Float32Array;
  readonly db: readonly Float64Array[];
}

function useFmt() {
  const { i18n } = useTranslation();
  return (v: number, digits = 2) => formatReadable(v, i18n.language, digits);
}

/** Một đoạn âm thanh đi qua 5 chặng: mẫu âm thanh → phổ tần số → 40 dải mel → gộp theo đoạn → duỗi thành 160 ô. */
export function AudioVectorSteps({ classes, clips }: AudioVectorStepsProps) {
  const { t } = useTranslation();
  const options = clips.map((clip) => {
    const cls = classes.find((c) => c.id === clip.classId);
    return { value: clip.id, label: `${cls?.name ?? '?'} #${clips.filter((c) => c.classId === clip.classId).indexOf(clip) + 1}` };
  });
  const [clipId, setClipId] = useState(options[0]?.value ?? '');
  const [frame, setFrame] = useState(Math.floor(FRAME_COUNT / 3));
  const [band, setBand] = useState(DEFAULT_BAND);
  const record = clips.find((c) => c.id === clipId) ?? clips[0];
  // tính lại ảnh phổ chỉ khi đổi sang đoạn âm thanh khác (bản ghi mới cùng dữ liệu thì giữ nguyên)
  const pcm = record?.pcm;
  const clip = useMemo(() => (pcm ? new Float32Array(pcm) : null), [pcm]);
  const db = useMemo(() => (clip ? logMelSpectrogram(clip) : null), [clip]);
  const base = useMemo(() => (db ? audioVectorBase(db) : null), [db]);
  const steps = useMemo(() => (clip && db && base ? audioFrameSteps(clip, db, base, frame, band) : null), [clip, db, base, frame, band]);
  if (!record || !clip || !db || !base || !steps) return null;

  const props: StageProps = { steps, base, clip, db };
  const stages: VectorStage[] = [
    { key: 'wave', title: t('vectorSteps.audio.waveTitle'), body: <WaveStage {...props} /> },
    { key: 'fft', title: t('vectorSteps.audio.fftTitle'), body: <FftStage {...props} /> },
    { key: 'mel', title: t('vectorSteps.audio.melTitle'), body: <MelStage {...props} /> },
    { key: 'pool', title: t('vectorSteps.audio.poolTitle'), body: <PoolStage {...props} onBand={setBand} /> },
    { key: 'flatten', title: t('vectorSteps.audio.flattenTitle'), body: <FlattenStage {...props} /> },
  ];
  return (
    <VectorWalkthrough lead={t('vectorSteps.audio.lead')}>
      <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
        <SelectField label={t('audio.inspector.clip')} value={record.id} options={options} onChange={setClipId} />
        <RangeField
          label={t('audio.inspector.frame')}
          value={frame}
          min={0}
          max={FRAME_COUNT - 1}
          onChange={setFrame}
          format={(v) => t('audio.inspector.frameValue', { n: v + 1, total: FRAME_COUNT, ms: v * 10 })}
        />
      </div>
      <VectorStepper label={t('vectorSteps.title')} stages={stages} />
    </VectorWalkthrough>
  );
}

function WaveStage({ steps, clip }: StageProps) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <p className="text-sm">{t('vectorSteps.audio.waveBody', { rate: AUDIO.sampleRate.toLocaleString(i18n.language) })}</p>
      <Waveform samples={clip} label={t('audio.inspector.waveLabel')} marker={{ start: steps.windowStart, length: AUDIO.winLength }} />
      <VectorCells
        label={t('vectorSteps.audio.samplesLabel', { ms: steps.frameStartMs })}
        caption={(n) => t('vectorSteps.audio.sample', { n })}
        digits={3}
        cells={steps.samples.map((value) => ({ value }))}
      />
      <p className="text-xs text-muted">{t('vectorSteps.audio.waveNote', { win: AUDIO.winLength, shown: steps.samples.length })}</p>
    </>
  );
}

function FftStage({ steps }: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  return (
    <>
      <p className="text-sm">{t('vectorSteps.audio.fftBody')}</p>
      <SpectrumLine power={steps.spectrum} label={t('audio.inspector.fftLabel', { n: steps.frame + 1 })} />
      <p className="font-mono text-sm" data-testid="audio-peak">{t('vectorSteps.audio.peak', { hz: fmt(steps.peakHz, 0), db: fmt(steps.peakDb, 1) })}</p>
      <p className="text-xs text-muted">{t('vectorSteps.audio.fftNote')}</p>
    </>
  );
}

function MelStage({ steps, db }: StageProps) {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-sm">{t('vectorSteps.audio.melBody', { bands: AUDIO.nMels })}</p>
      <VectorCells
        label={t('vectorSteps.audio.melLabel', { n: steps.frame + 1 })}
        caption={(n) => t('vectorSteps.audio.band', { n })}
        digits={0}
        scale="range"
        cells={steps.melColumn}
      />
      <div className="max-w-md">
        <SpectrogramHeat db={db} frame={steps.frame} label={t('audio.inspector.melLabel')} />
      </div>
      <p className="text-xs text-muted">{t('vectorSteps.audio.melNote', { frames: FRAME_COUNT })}</p>
    </>
  );
}

function PoolStage({ steps, base, db, onBand }: StageProps & { readonly onBand: (band: number) => void }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const { pooling } = steps;
  const head = pooling.values.slice(0, SUM_HEAD).map((v) => fmt(v, 1));
  const last = pooling.values.at(-1);
  const sum = pooling.values.length > SUM_HEAD + 1 && last !== undefined ? `${head.join(' + ')} + … + ${fmt(last, 1)}` : pooling.values.map((v) => fmt(v, 1)).join(' + ');
  return (
    <>
      <p className="text-sm">{t('vectorSteps.audio.poolBody', { segments: AUDIO.timeSegments })}</p>
      <div className="max-w-xs">
        <RangeField
          label={t('vectorSteps.audio.bandPick')}
          value={pooling.band}
          min={0}
          max={AUDIO.nMels - 1}
          onChange={onBand}
          format={(v) => t('vectorSteps.audio.bandValue', { n: v + 1, hz: Math.round(base.bandCenters[v] ?? 0) })}
        />
      </div>
      <div className="max-w-md">
        <SpectrogramHeat db={db} bounds={base.bounds} frame={steps.frame} label={t('audio.inspector.melLabel')} />
      </div>
      <p className="font-mono text-sm" data-testid="audio-pool-formula">
        {t('vectorSteps.audio.poolFormula', { sum, k: pooling.values.length, mean: fmt(pooling.mean, 1), n: pooling.cell + 1 })}
      </p>
      <p className="text-xs text-muted">
        {t('vectorSteps.audio.poolNote', { s: pooling.segment + 1, from: pooling.from + 1, to: pooling.to, band: pooling.band + 1 })}
      </p>
    </>
  );
}

function FlattenStage({ base }: StageProps) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [active, setActive] = useState<number | null>(null);
  const [flight, setFlight] = useState(0);
  const cells = useMemo(
    () => base.cells.map((c, i) => ({ ...c, label: t('vectorSteps.audio.cellLabel', { s: Math.floor(i / AUDIO.nMels) + 1, m: (i % AUDIO.nMels) + 1 }) })),
    [base.cells, t],
  );
  const cell = active === null ? undefined : cells[active];
  return (
    <>
      <p className="text-sm">{t('vectorSteps.audio.flattenBody', { segments: AUDIO.timeSegments, bands: AUDIO.nMels, n: cells.length })}</p>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <VectorCells key={flight} fly digits={0} scale="range" label={t('vectorSteps.audio.vectorLabel', { n: cells.length })} cells={cells} activeIndex={active} onActive={setActive} />
          <p className="min-h-5 text-sm" aria-live="polite" data-testid="audio-cell-source">
            {cell && active !== null
              ? t('vectorSteps.audio.cellFrom', {
                  n: active + 1,
                  value: fmt(cell.value, 1),
                  s: Math.floor(active / AUDIO.nMels) + 1,
                  m: (active % AUDIO.nMels) + 1,
                  hz: Math.round(base.bandCenters[active % AUDIO.nMels] ?? 0),
                })
              : t('vectorSteps.hoverHint')}
          </p>
          <button type="button" className="btn text-sm" onClick={() => setFlight((f) => f + 1)}>{t('vectorSteps.replay')}</button>
        </div>
        <FeatureGrid values={base.pooled} label={t('audio.inspector.poolLabel')} highlight={active} />
      </div>
    </>
  );
}
