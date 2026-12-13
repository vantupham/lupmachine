import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bytesToBase64 } from '@/core/model-export/image/model-data';
import type { ImageModel, ImageModelData } from '@/runtime/lup-vision';
import type { StoredImage } from '@/storage/db';
import { decodeStoredImage, fileToStoredImage } from '@/features/studio/image/image-codec.browser';
import { LiveCamera } from '@/features/studio/image/lab/LiveCamera';
import { getErrorMessage } from '@/ui/error-message';
import type { RunnerOutput } from './runner-output';
import type { OpenedPackage } from './open-package';

type ImagePackage = Extract<OpenedPackage, { kind: 'image' }>;

interface ImagePanelProps {
  readonly opened: ImagePackage;
  readonly onOutput: (output: RunnerOutput) => void;
}

/** Ảnh: camera (lật như gương) hoặc ảnh có sẵn, cắt phần vuông giữa 224 × 224 như Studio, chạy mô hình trong tfjs/. */
export function ImagePanel({ opened, onOutput }: ImagePanelProps) {
  const { t } = useTranslation();
  const [model, setModel] = useState<ImageModel | null>(null);
  /** Mô hình còn dùng được (chưa bị giải phóng): khung hình đang giải mã dở không chạy trên mô hình đã bỏ. */
  const liveModel = useRef<ImageModel | null>(null);
  const [live, setLive] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let loaded: ImageModel | null = null;
    let isActive = true;
    // TensorFlow.js (khá nặng) chỉ tải khi mở một mô hình ảnh.
    import('@/runtime/lup-vision')
      // open-package đã kiểm khuôn model.json và tổng cỡ trọng số; TF.js kiểm tiếp từng trọng số khi nạp.
      .then((vision) => vision.loadImageModel({ labels: opened.labels, modelJson: opened.modelJson as unknown as ImageModelData['modelJson'], weights: bytesToBase64(opened.weights) }))
      .then((m) => {
        loaded = m;
        if (!isActive) return m.dispose();
        liveModel.current = m;
        setModel(m);
      })
      .catch((err: unknown) => {
        if (isActive) setLoadError(getErrorMessage(err));
      });
    return () => {
      isActive = false;
      liveModel.current = null;
      loaded?.dispose();
    };
  }, [opened]);

  const predict = useCallback(
    async (image: StoredImage) => {
      const pixels = await decodeStoredImage(image);
      const current = liveModel.current;
      if (!current) return;
      const p = current.predictPixels(pixels);
      onOutput({ kind: 'class', label: p.label, slug: p.slug, scores: p.probabilities });
    },
    [onOutput],
  );

  const upload = async (picked: File) => {
    setLive(false);
    setError(null);
    try {
      await predict(await fileToStoredImage(picked));
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  };

  if (loadError) return <p role="alert" className="text-sm text-danger">{t('runner.loadError', { message: loadError })}</p>;
  if (!model) return <p role="status" className="text-sm text-muted">{t('runner.loadingModel')}</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => setLive(!live)}>
          {live ? t('runner.cameraOff') : t('runner.cameraOn')}
        </button>
        <label className="btn btn-ghost cursor-pointer">
          {t('runner.photo')}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) void upload(picked);
            }}
          />
        </label>
      </div>
      {live && <LiveCamera isPaused={false} onFrame={(image, isCurrent) => (isCurrent() ? predict(image) : Promise.resolve())} onError={(err) => setError(getErrorMessage(err))} />}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
