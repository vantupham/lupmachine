import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPosePredictor } from '@/core/model-export/predict';
import type { PoseModelFile } from '@/core/model-export/schema';
import { PoseCamera } from '@/features/studio/pose/PoseCamera';
import { grabFrame, imageFromFile, loadDetector, type PoseDetection } from '@/features/studio/pose/pose-io.browser';
import { Skeleton } from '@/features/studio/pose/Skeleton';
import { getErrorMessage } from '@/ui/error-message';
import { fromPrediction, runSafely, type RunnerOutput } from './runner-output';

interface PosePanelProps {
  readonly file: PoseModelFile;
  readonly onOutput: (output: RunnerOutput) => void;
}

/** Camera (lật như gương, bàn tay có khung hướng dẫn) hoặc ảnh: cùng mô hình nhận dạng khớp và cách xử lý của Studio. */
export function PosePanel({ file, onOutput }: PosePanelProps) {
  const { t } = useTranslation();
  const predictor = useMemo(() => createPosePredictor(file), [file]);
  const [live, setLive] = useState(false);
  const [photo, setPhoto] = useState<PoseDetection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploads = useRef(0);

  const show = useCallback(
    (detection: PoseDetection) => onOutput(runSafely(() => fromPrediction(predictor.predict(detection.keypoints), file.classNames))),
    [predictor, file.classNames, onOutput],
  );

  const upload = async (picked: File) => {
    // Chọn nhiều ảnh liên tiếp: chỉ ảnh chọn SAU CÙNG được hiện, dù ảnh trước nhận dạng xong muộn hơn.
    const request = ++uploads.current;
    setError(null);
    setLive(false);
    try {
      const frame = grabFrame(await imageFromFile(picked), false);
      if (!frame) throw new Error(t('pose.use.badImage'));
      const detection = await (await loadDetector(file.pose))(frame);
      if (request !== uploads.current) return;
      setPhoto(detection);
      show(detection);
    } catch (err: unknown) {
      if (request === uploads.current) setError(getErrorMessage(err));
    }
  };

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
      {live && <PoseCamera kind={file.pose} onDetection={show} />}
      {!live && photo && <Skeleton kind={file.pose} keypoints={photo.keypoints} width={photo.width} height={photo.height} label={t('pose.camera.overlay')} />}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
