import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createAudioPredictor } from '@/core/model-export/predict';
import type { AudioModelFile } from '@/core/model-export/schema';
import { decodeAudioFile, recordClip, type Recording } from '@/features/studio/audio/audio-io.browser';
import { getErrorMessage } from '@/ui/error-message';
import { fromPrediction, runSafely, type RunnerOutput } from './runner-output';

/** Thu đủ 1 giây sau một chút trễ lúc bắt đầu (giống trang index.html trong gói). */
const RECORD_SECONDS = 1.5;

interface AudioPanelProps {
  readonly file: AudioModelFile;
  readonly onOutput: (output: RunnerOutput) => void;
}

export function AudioPanel({ file, onOutput }: AudioPanelProps) {
  const { t } = useTranslation();
  const predictor = useMemo(() => createAudioPredictor(file), [file]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recording = useRef<Recording | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      recording.current?.cancel();
    };
  }, []);

  const run = async (read: () => Promise<Float32Array>) => {
    setBusy(true);
    setError(null);
    try {
      const samples = await read();
      if (isMounted.current) onOutput(runSafely(() => fromPrediction(predictor.predict(samples), file.classNames)));
    } catch (err: unknown) {
      if (isMounted.current) setError(getErrorMessage(err));
    } finally {
      recording.current = null;
      setBusy(false);
    }
  };

  const record = () =>
    run(async () => {
      const clip = await recordClip(RECORD_SECONDS);
      // Đã rời trang trong lúc trình duyệt hỏi quyền micro: tắt micro ngay.
      if (!isMounted.current) {
        clip.cancel();
        throw new DOMException('Đã rời trang', 'AbortError');
      }
      recording.current = clip;
      return clip.result;
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void record()}>
          {busy ? t('runner.recording') : t('runner.record')}
        </button>
        <label className={`btn btn-ghost cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          {t('runner.audioFile')}
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) void run(() => decodeAudioFile(picked));
            }}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
