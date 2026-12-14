import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import type { ClassRecord, StoredImage } from '@/storage/db';
import { getErrorMessage } from '@/ui/error-message';
import { ACCEPTED_IMAGE_TYPES, validateImageFile } from '../image-file';
import { fileToStoredImage } from '../image-codec.browser';
import { analyzeImage } from '../lab/analyze-image';
import { LiveCamera } from '../lab/LiveCamera';
import { predictProbe } from '../lab/probe';
import type { ImageLab } from '../lab/useImageLab';
import { Camera, ImageUp, Pause } from '@/ui/icons';
import { ProbaBars } from '@/features/studio/quick/ProbaBars';
import { PreviewBusy, useFileUrl } from '@/features/studio/quick/PreviewBusy';
import { loadFeatureExtractor } from '../feature-loader.browser';

interface QuickPreviewProps {
  readonly classes: readonly ClassRecord[];
  readonly lab: ImageLab;
  /** Hộp chụp ảnh đang dùng webcam: tạm tắt xem thử (nhiều máy không mở được một camera hai lần). */
  readonly isCameraBusy: boolean;
}

/** Cột 3: thử mô hình ngay với webcam hoặc một tệp ảnh. Ảnh thử không được lưu. */
export function QuickPreview({ classes, lab, isCameraBusy }: QuickPreviewProps) {
  const { t } = useTranslation();
  const params = lab.snapshot?.params ?? null;
  if (!params) return <p className="text-sm text-muted">{t('project.quick.needModel')}</p>;
  return <PreviewLab classes={classes} params={params} isCameraBusy={isCameraBusy} />;
}

interface PredictionProps {
  readonly classes: readonly ClassRecord[];
  readonly params: SoftmaxParams;
}

function PreviewLab({ classes, params, isCameraBusy }: PredictionProps & { readonly isCameraBusy: boolean }) {
  const { t } = useTranslation();
  const [isLive, setIsLive] = useState(false);
  const [vector, setVector] = useState<Float32Array | null>(null);
  /** Ảnh người dùng vừa tải lên để thử: hiện cùng kết quả (không lưu). */
  const [photo, setPhoto] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Mỗi hành động mới tăng số này; kết quả của hành động cũ về muộn bị bỏ qua. */
  const request = useRef(0);
  const photoUrl = useFileUrl(isLive ? null : photo);

  // Nạp sẵn bộ nhận dạng ảnh (sau khi tải lại trang mô hình đã có nhưng bộ này chưa nạp): lần thử đầu đỡ chờ.
  useEffect(() => {
    loadFeatureExtractor().catch((err: unknown) => console.warn('Chưa nạp sẵn được bộ nhận dạng ảnh', err));
  }, []);

  const show = async (image: StoredImage, isCurrent: () => boolean) => {
    const next = await analyzeImage(image);
    if (!isCurrent()) return;
    setVector(next);
    setError(null);
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; // lấy tệp TRƯỚC khi xóa giá trị ô chọn tệp
    e.target.value = '';
    if (!file) return;
    const rejected = validateImageFile(file);
    if (rejected) return setError(t('project.use.rejected', { reason: t(`project.upload.reasons.${rejected}`) }));
    const mine = ++request.current;
    const isCurrent = () => mine === request.current;
    setIsLive(false);
    setPhoto(file);
    setVector(null);
    setError(null);
    setIsAnalyzing(true);
    try {
      await show(await fileToStoredImage(file), isCurrent);
    } catch (err: unknown) {
      console.error('Không thử được ảnh', err);
      if (isCurrent()) setError(t('project.quick.previewError', { message: getErrorMessage(err) }));
    } finally {
      if (isCurrent()) setIsAnalyzing(false);
    }
  };

  const toggleLive = () => {
    request.current++;
    setIsAnalyzing(false);
    setVector(null);
    setPhoto(null);
    setIsLive((on) => !on);
  };

  const top = vector ? topClass(classes, params, vector) : null;
  const isWaitingLive = isLive && !isCameraBusy && !vector && !error;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost px-2.5 py-1 text-sm" onClick={toggleLive}>
          {isLive ? <Pause /> : <Camera />}
          {isLive ? t('project.quick.liveStop') : t('project.quick.liveStart')}
        </button>
        <label className="btn btn-ghost cursor-pointer px-2.5 py-1 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
          <ImageUp /> {t('project.quick.tryFileShort')}
          <input type="file" accept={ACCEPTED_IMAGE_TYPES.join(',')} aria-label={t('project.quick.tryFile')} className="sr-only" onChange={(e) => void onUpload(e)} />
        </label>
      </div>
      {isLive && isCameraBusy && <p className="text-sm text-muted">{t('project.quick.cameraBusy')}</p>}
      {isLive && !isCameraBusy && (
        <LiveCamera
          isPaused={false}
          onFrame={show}
          onError={(err) => setError(t('project.quick.previewError', { message: getErrorMessage(err) }))}
        />
      )}
      {photoUrl && <TriedPhoto url={photoUrl} label={top} isAnalyzing={isAnalyzing} />}
      {(isAnalyzing || isWaitingLive) && <PreviewBusy label={t('project.quick.analyzing')} />}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {vector && <Prediction classes={classes} params={params} vector={vector} />}
    </div>
  );
}

/** Ảnh vừa tải lên, cắt ô vuông giữa đúng như máy nhìn; góc dưới ghi lớp máy đoán. */
function TriedPhoto({ url, label, isAnalyzing }: { readonly url: string; readonly label: string | null; readonly isAnalyzing: boolean }) {
  const { t } = useTranslation();
  return (
    <figure className="relative aspect-square w-full max-w-sm overflow-hidden rounded border border-rule bg-surface">
      <img src={url} alt={t('project.quick.triedPhoto')} className={`h-full w-full object-cover transition-opacity ${isAnalyzing ? 'opacity-60' : ''}`} />
      {label && (
        <figcaption className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-sm font-semibold text-white">{label}</figcaption>
      )}
    </figure>
  );
}

function topClass(classes: readonly ClassRecord[], params: SoftmaxParams, vector: Float32Array): string | null {
  return classes[predictProbe(params, vector).predicted]?.name ?? null;
}

function Prediction({ classes, params, vector }: PredictionProps & { readonly vector: Float32Array }) {
  const { probabilities } = predictProbe(params, vector);
  return <ProbaBars classNames={classes.map((c) => c.name)} probabilities={probabilities} />;
}
