import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HippoPhoto } from './HippoPhoto';
import {
  SPECIMEN_PIXELS,
  SPECIMEN_SIZE,
  SPECIMEN_STAGES,
  STAGE_DURATION_MS,
  nextStage,
  type SpecimenPixel,
  type SpecimenStage,
} from './pixel-specimen-data';

/** Độ trễ giữa hai đường chéo liền nhau, để ảnh đổi dần như một làn sóng. */
const WAVE_STEP_MS = 40;
const DARK_TEXT = '#1b2433';
const LIGHT_TEXT = '#ffffff';
const GRAY_MIDPOINT = 128;

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Chạy vòng các chặng; người dùng giảm chuyển động thì đứng yên ở chặng cuối (bảng số). */
function useSpecimenStage(): SpecimenStage {
  const [isStill] = useState(prefersReducedMotion);
  const [stage, setStage] = useState<SpecimenStage>(isStill ? 'numbers' : 'photo');

  useEffect(() => {
    if (isStill) return undefined;
    const timer = window.setTimeout(() => setStage(nextStage), STAGE_DURATION_MS[stage]);
    return () => window.clearTimeout(timer);
  }, [isStill, stage]);

  return stage;
}

interface PixelCellProps {
  readonly pixel: SpecimenPixel;
  readonly index: number;
  readonly stage: SpecimenStage;
}

function PixelCell({ pixel, index, stage }: PixelCellProps) {
  const { color, gray } = pixel;
  const row = Math.floor(index / SPECIMEN_SIZE);
  const col = index % SPECIMEN_SIZE;
  const delay = `${(row + col) * WAVE_STEP_MS}ms`;
  const isGray = stage === 'gray' || stage === 'numbers';
  const showNumber = stage === 'numbers';

  return (
    <div
      className="flex aspect-square items-center justify-center font-mono text-[9px] leading-none xl:text-[10px]"
      style={{
        backgroundColor: isGray ? `rgb(${gray} ${gray} ${gray})` : color,
        transition: `background-color 600ms ease ${delay}`,
      }}
    >
      <span
        style={{
          color: gray < GRAY_MIDPOINT ? LIGHT_TEXT : DARK_TEXT,
          opacity: showNumber ? 1 : 0,
          transform: showNumber ? 'scale(1)' : 'scale(0.4)',
          transition: `opacity 350ms ease ${delay}, transform 350ms ease ${delay}`,
        }}
      >
        {gray}
      </span>
    </div>
  );
}

/** Minh họa trang chủ: ảnh con hà mã → các điểm ảnh → độ sáng → bảng số 0–255 máy tính thực sự thấy. */
export function PixelSpecimen({ caption }: { readonly caption: string }) {
  const { t } = useTranslation();
  const stage = useSpecimenStage();
  const isPhoto = stage === 'photo';

  return (
    <figure aria-hidden="true" className="lab-card hidden p-4 lg:block" data-stage={stage}>
      <div className="relative overflow-hidden rounded-sm bg-rule">
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${SPECIMEN_SIZE}, minmax(0, 1fr))`,
            gap: isPhoto ? 0 : 1,
            transition: 'gap 500ms ease',
          }}
        >
          {SPECIMEN_PIXELS.map((pixel, i) => (
            <PixelCell key={i} pixel={pixel} index={i} stage={stage} />
          ))}
        </div>
        <HippoPhoto
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{
            opacity: isPhoto ? 1 : 0,
            filter: isPhoto ? 'none' : 'blur(6px)',
            transform: isPhoto ? 'scale(1)' : 'scale(1.06)',
            transition: 'opacity 900ms ease, filter 900ms ease, transform 900ms ease',
          }}
        />
      </div>
      <ol className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {SPECIMEN_STAGES.map((s, i) => (
          <li
            key={s}
            className={`rounded-full px-2 py-0.5 transition-colors duration-300 ${
              s === stage ? 'bg-accent text-accent-ink' : 'bg-rule/40 text-muted'
            }`}
          >
            {i + 1}. {t(`home.specimenStages.${s}`)}
          </li>
        ))}
      </ol>
      <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}
