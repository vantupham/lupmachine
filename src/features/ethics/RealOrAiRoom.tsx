import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  parseRealOrAiManifest,
  REAL_OR_AI_CLUES,
  REAL_OR_AI_DATASET,
  REAL_OR_AI_INTRO,
  REAL_OR_AI_STEPS,
  REAL_OR_AI_STEPS_TITLE,
  scoreGuesses,
  type RealOrAiImage,
  type RealOrAiKind,
} from '@/content/ethics/real-or-ai';
import { CircleCheck, Image as ImageIcon, RotateCcw, TriangleAlert } from '@/ui/icons';

const KINDS: readonly RealOrAiKind[] = ['real', 'ai'];

function datasetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}datasets/${REAL_OR_AI_DATASET}/${file}`;
}

type LoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly images: readonly RealOrAiImage[] }
  | { readonly kind: 'error'; readonly message: string };

/** Tải và kiểm tra manifest của bộ ảnh (lưu ngoại tuyến khi dùng lần đầu). */
function useRealOrAiImages(): LoadState {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  useEffect(() => {
    let isActive = true;
    fetch(datasetUrl('manifest.json'))
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return parseRealOrAiManifest(await response.json());
      })
      .then(
        (manifest) => isActive && setState({ kind: 'ready', images: manifest.images }),
        (error: unknown) => {
          console.error('Không tải được bộ ảnh Thật hay AI tạo', error);
          if (isActive) setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
        },
      );
    return () => {
      isActive = false;
    };
  }, []);
  return state;
}

/** Thật hay AI tạo? Đoán từng ảnh, xem dấu hiệu, rồi học cách kiểm tra nguồn gốc ảnh. */
export function RealOrAiRoom() {
  const { t } = useTranslation();
  const state = useRealOrAiImages();
  const [guesses, setGuesses] = useState<Readonly<Record<string, RealOrAiKind>>>({});

  return (
    <section aria-labelledby="real-or-ai-title" className="lab-card space-y-5 p-5" data-testid="real-or-ai">
      <div className="space-y-1">
        <h2 id="real-or-ai-title" lang="vi" className="flex items-center gap-2 font-display text-2xl font-bold">
          <ImageIcon aria-hidden="true" />
          {REAL_OR_AI_INTRO.title}
        </h2>
        <p lang="vi">{REAL_OR_AI_INTRO.lead}</p>
        <p lang="vi" className="text-sm text-muted">{REAL_OR_AI_INTRO.disclaimer}</p>
      </div>

      {state.kind === 'loading' && <p className="text-sm text-muted">{t('ethics.realOrAi.loading')}</p>}
      {state.kind === 'error' && <p role="alert" className="text-sm text-danger">{t('ethics.realOrAi.loadError', { message: state.message })}</p>}
      {state.kind === 'ready' && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {state.images.map((image, i) => (
              <ImageCard key={image.id} n={i + 1} image={image} guess={guesses[image.id]} onGuess={(kind) => setGuesses((prev) => ({ ...prev, [image.id]: kind }))} />
            ))}
          </ul>
          <Score images={state.images} guesses={guesses} onReset={() => setGuesses({})} />
        </>
      )}

      <div className="space-y-2">
        <h3 lang="vi" className="font-semibold">{REAL_OR_AI_STEPS_TITLE}</h3>
        <ol lang="vi" className="list-decimal space-y-1 pl-5 text-sm">
          {REAL_OR_AI_STEPS.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </div>
    </section>
  );
}

interface ImageCardProps {
  readonly n: number;
  readonly image: RealOrAiImage;
  readonly guess: RealOrAiKind | undefined;
  readonly onGuess: (kind: RealOrAiKind) => void;
}

function ImageCard({ n, image, guess, onGuess }: ImageCardProps) {
  const { t } = useTranslation();
  const isRight = guess === image.kind;
  return (
    <li className="space-y-2 rounded border border-rule p-3" data-testid={`real-or-ai-${n}`}>
      <img src={datasetUrl(image.file)} alt={t('ethics.realOrAi.imageAlt', { n })} width={400} height={400} loading="lazy" className="aspect-square w-full rounded object-cover" />
      <div role="group" aria-label={t('ethics.realOrAi.question', { n })} className="flex gap-2">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={guess === kind}
            // Đã đoán thì khóa lựa chọn kia; nút đã chọn vẫn giữ màu đậm để thấy em chọn gì.
            disabled={guess !== undefined && guess !== kind}
            onClick={() => guess === undefined && onGuess(kind)}
            className={`btn flex-1 text-sm ${guess === kind ? 'btn-primary' : 'btn-ghost'}`}
          >
            {t(`ethics.realOrAi.kinds.${kind}`)}
          </button>
        ))}
      </div>
      {guess !== undefined && (
        <div className="space-y-1 text-sm" role="status">
          <p className={`font-semibold ${isRight ? 'text-accent' : 'text-warning'}`}>
            {isRight ? <CircleCheck aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}{' '}
            {t(isRight ? 'ethics.realOrAi.right' : 'ethics.realOrAi.wrong', { answer: t(`ethics.realOrAi.answers.${image.kind}`) })}
          </p>
          <p lang="vi">{REAL_OR_AI_CLUES[image.id]}</p>
          <p className="text-xs text-muted">
            {t('ethics.realOrAi.credit', { author: image.credit.author })}{' '}
            <a href={image.credit.licenseUrl} target="_blank" rel="noreferrer" className="underline">{image.credit.license}</a>
            {' · '}
            <a href={image.credit.source} target="_blank" rel="noreferrer" className="underline">Wikimedia Commons</a>
          </p>
        </div>
      )}
    </li>
  );
}

interface ScoreProps {
  readonly images: readonly RealOrAiImage[];
  readonly guesses: Readonly<Record<string, RealOrAiKind>>;
  readonly onReset: () => void;
}

function Score({ images, guesses, onReset }: ScoreProps) {
  const { t } = useTranslation();
  const { correct, answered } = scoreGuesses(images, guesses);
  if (answered === 0) return null;
  const isDone = answered === images.length;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="font-medium" data-testid="real-or-ai-score">
        {t(isDone ? 'ethics.realOrAi.scoreDone' : 'ethics.realOrAi.score', { correct, answered, total: images.length })}
      </p>
      {isDone && (
        <button type="button" className="btn btn-ghost text-sm" onClick={onReset}>
          <RotateCcw />
          {t('ethics.realOrAi.retry')}
        </button>
      )}
    </div>
  );
}
