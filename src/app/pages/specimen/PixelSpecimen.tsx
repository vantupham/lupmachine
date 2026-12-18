import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { CatPhoto } from './CatPhoto';
import { ElephantPhoto } from './ElephantPhoto';
import { HippoPhoto } from './HippoPhoto';
import { PandaPhoto } from './PandaPhoto';
import type { PhotoProps } from './photo-props';
import { RabbitPhoto } from './RabbitPhoto';
import {
  SPECIMEN_SIZE,
  SPECIMEN_STAGES,
  STAGE_DURATION_MS,
  nextAnimal,
  nextStage,
  randomAnimal,
  specimenPixels,
  type AnimalId,
  type SpecimenPixel,
  type SpecimenStage,
} from './pixel-specimen-data';

const PHOTOS: Readonly<Record<AnimalId, ComponentType<PhotoProps>>> = {
  hippo: HippoPhoto,
  elephant: ElephantPhoto,
  rabbit: RabbitPhoto,
  cat: CatPhoto,
  panda: PandaPhoto,
};

/** Độ trễ giữa hai đường chéo liền nhau, để ảnh đổi dần như một làn sóng. */
const WAVE_STEP_MS = 40;
const DARK_TEXT = '#1b2433';
const LIGHT_TEXT = '#ffffff';
const GRAY_MIDPOINT = 128;

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

interface SpecimenState {
  readonly animal: AnimalId;
  readonly stage: SpecimenStage;
}

/** Sang chặng sau; hết bảng số thì quay về ảnh của con vật kế tiếp. */
function advance(state: SpecimenState): SpecimenState {
  const stage = nextStage(state.stage);
  return { stage, animal: stage === 'photo' ? nextAnimal(state.animal) : state.animal };
}

/**
 * Bắt đầu từ một con vật ngẫu nhiên rồi chạy vòng các chặng, mỗi vòng một con.
 * Người dùng giảm chuyển động thì đứng yên ở bảng số của con vật đó.
 */
function useSpecimenCycle(): SpecimenState {
  const [isStill] = useState(prefersReducedMotion);
  const [state, setState] = useState<SpecimenState>(() => ({ animal: randomAnimal(), stage: isStill ? 'numbers' : 'photo' }));

  useEffect(() => {
    if (isStill) return undefined;
    const timer = window.setTimeout(() => setState(advance), STAGE_DURATION_MS[state.stage]);
    return () => window.clearTimeout(timer);
  }, [isStill, state.stage]);

  return state;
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

/** Minh họa trang chủ: ảnh một con vật → các điểm ảnh → độ sáng → bảng số 0–255 máy tính thực sự thấy. */
export function PixelSpecimen({ caption }: { readonly caption: string }) {
  const { t } = useTranslation();
  const { animal, stage } = useSpecimenCycle();
  const isPhoto = stage === 'photo';
  const pixels = useMemo(() => specimenPixels(animal), [animal]);
  const Photo = PHOTOS[animal];

  return (
    <figure aria-hidden="true" className="lab-card hidden p-4 lg:block" data-stage={stage} data-animal={animal}>
      <div className="relative overflow-hidden rounded-sm bg-rule">
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${SPECIMEN_SIZE}, minmax(0, 1fr))`,
            gap: isPhoto ? 0 : 1,
            transition: 'gap 500ms ease',
          }}
        >
          {pixels.map((pixel, i) => (
            <PixelCell key={i} pixel={pixel} index={i} stage={stage} />
          ))}
        </div>
        <Photo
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
            {i + 1}. {s === 'photo' ? t('home.specimenPhotoOf', { animal: t(`home.specimenAnimals.${animal}`) }) : t(`home.specimenStages.${s}`)}
          </li>
        ))}
      </ol>
      <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}
