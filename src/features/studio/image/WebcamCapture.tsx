import { useCallback, useEffect, useRef, useState } from 'react';
import { ConsentNote } from '@/ui/ConsentNote';
import { useTranslation } from 'react-i18next';
import type { StoredImage } from '@/storage/db';
import { Dialog } from '@/ui/Dialog';
import { FaceBlurError } from './face-blur-error';
import { useCamera } from './useCamera';
import { useObjectUrl } from './useObjectUrl';
import { LoaderCircle, Lock } from '@/ui/icons';
import { useDelayedFlag } from '@/ui/use-delayed-flag';

/** Chụp liên tục khoảng 6–7 ảnh mỗi giây khi giữ nút. */
const BURST_INTERVAL_MS = 150;
/** Khung hình xử lý lâu hơn chừng này (thường là lần đầu: tải bộ làm mờ khuôn mặt) thì báo "đang chuẩn bị". */
const SLOW_FRAME_MS = 300;
/** Thời gian chớp sáng khi bấm chụp: phản hồi tức thì, kể cả khi ảnh còn đang được xử lý. */
const FLASH_MS = 160;

type PrepareState = 'preparing' | 'ready' | 'failed';

/**
 * Nạp sẵn những gì khung hình đầu cần (bộ làm mờ khuôn mặt) ngay khi mở hộp thoại.
 * Lỗi thì vẫn cho chụp: lần chụp sẽ thử nạp lại và báo lỗi rõ ràng nếu vẫn hỏng.
 */
function usePrepare(prepare: (() => Promise<void>) | undefined): PrepareState {
  const [state, setState] = useState<PrepareState>(prepare ? 'preparing' : 'ready');
  useEffect(() => {
    if (!prepare) return undefined;
    let isActive = true;
    prepare().then(
      () => isActive && setState('ready'),
      () => isActive && setState('failed'),
    );
    return () => {
      isActive = false;
    };
  }, [prepare]);
  return state;
}

/** Chớp sáng trên khung webcam mỗi lần bấm chụp. */
function useFlash(): readonly [boolean, () => void] {
  const [isOn, setIsOn] = useState(false);
  const timerRef = useRef<number | null>(null);
  const flash = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setIsOn(true);
    timerRef.current = window.setTimeout(() => setIsOn(false), FLASH_MS);
  }, []);
  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);
  return [isOn, flash];
}

interface WebcamCaptureProps {
  readonly title: string;
  readonly remaining: number;
  readonly captureFrame: (video: HTMLVideoElement) => Promise<StoredImage>;
  /** Việc chuẩn bị chạy ngay khi mở (ví dụ nạp bộ làm mờ khuôn mặt); trong lúc đó khóa nút chụp và báo cho người dùng. */
  readonly prepare?: (() => Promise<void>) | undefined;
  readonly onDone: (images: StoredImage[]) => void;
}

export function WebcamCapture({ title, remaining, captureFrame, prepare, onDone }: WebcamCaptureProps) {
  const { t } = useTranslation();
  const { videoRef, state } = useCamera();
  const prepareState = usePrepare(prepare);
  const isPreparing = prepareState === 'preparing';
  const [isFlashing, flash] = useFlash();
  const capturedRef = useRef<StoredImage[]>([]);
  const timerRef = useRef<number | null>(null);
  /** Ảnh đã chụp trong lần mở hộp này, để xem lại ngay khi đang chụp. */
  const [shots, setShots] = useState<readonly StoredImage[]>([]);
  const count = shots.length;
  const [error, setError] = useState<string | null>(null);
  /** Một khung hình đang được xử lý (làm mờ, mã hóa): bỏ qua nhịp chụp tiếp theo thay vì chạy chồng. */
  const busyRef = useRef(false);
  const [isBusy, setIsBusy] = useState(false);

  const snap = useCallback(async () => {
    const video = videoRef.current;
    if (!video || busyRef.current || capturedRef.current.length >= remaining) return;
    busyRef.current = true;
    setIsBusy(true);
    flash();
    try {
      const image = await captureFrame(video);
      capturedRef.current = [...capturedRef.current, image];
      setShots(capturedRef.current);
      setError(null);
    } catch (err: unknown) {
      setError(t(err instanceof FaceBlurError ? 'project.webcam.blurError' : 'project.webcam.snapError'));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  }, [captureFrame, flash, remaining, t, videoRef]);

  const stopBurst = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const startBurst = () => {
    stopBurst();
    void snap();
    timerRef.current = window.setInterval(() => void snap(), BURST_INTERVAL_MS);
  };

  useEffect(() => stopBurst, [stopBurst]);

  const finish = useCallback(() => {
    stopBurst();
    onDone(capturedRef.current);
  }, [onDone, stopBurst]);

  const isFull = count >= remaining;
  const isSlow = useDelayedFlag(isBusy, SLOW_FRAME_MS);
  const canCapture = state === 'ready' && !isFull && !isPreparing;

  return (
    <Dialog title={title} closeLabel={t('project.webcam.done')} onClose={finish}>
      <div className="grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="relative aspect-square w-full max-w-sm overflow-hidden rounded border border-rule bg-black">
          {/* Lật ngang như gương; phần ngoài ô vuông giữa sẽ bị cắt khi lưu. */}
          <video ref={videoRef} muted playsInline className="h-full w-full -scale-x-100 object-cover" />
          <div
            aria-hidden="true"
            data-testid="webcam-flash"
            data-on={isFlashing}
            className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${isFlashing ? 'opacity-70' : 'opacity-0'}`}
          />
          {state === 'ready' && isPreparing && (
            <p
              role="status"
              data-testid="webcam-warming"
              className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/70 p-2 text-center text-sm text-white"
            >
              <LoaderCircle className="animate-spin" /> {t('project.webcam.warming')}
            </p>
          )}
          {state !== 'ready' && (
            <p role={state === 'starting' ? 'status' : 'alert'} className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white">
              {t(`project.webcam.${state}`)}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <p className="font-mono text-2xl" role="status" aria-live="polite">
            {t('project.webcam.captured', { count })}
          </p>
          {isSlow && (
            <p className="flex items-center gap-2 text-sm text-primary" data-testid="webcam-preparing">
              <LoaderCircle className="animate-spin" /> {t('project.webcam.preparing')}
            </p>
          )}
          {isFull && <p className="text-sm text-warning">{t('project.webcam.full', { max: count })}</p>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary select-none"
              disabled={!canCapture}
              onPointerDown={startBurst}
              onPointerUp={stopBurst}
              onPointerLeave={stopBurst}
              onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && startBurst()}
              onKeyUp={stopBurst}
            >
              <span aria-hidden="true" className="inline-block size-2.5 rounded-full bg-danger" /> {t('project.webcam.hold')}
            </button>
            {/* Khóa trong lúc đang xử lý khung trước (làm mờ, mã hóa) để cú bấm không bị bỏ qua âm thầm. */}
            <button type="button" className="btn btn-ghost" disabled={!canCapture || isBusy} onClick={() => void snap()}>
              {t('project.webcam.snap')}
            </button>
          </div>
          {(shots.length > 0 || isBusy) && (
            <ul aria-label={t('project.webcam.shotsLabel')} className="grid max-h-48 grid-cols-6 gap-1 overflow-y-auto sm:grid-cols-8" data-testid="webcam-shots">
              {isBusy && <PendingThumb />}
              {[...shots].reverse().map((image, i) => (
                <ShotThumb key={shots.length - i} image={image} />
              ))}
            </ul>
          )}
          <ConsentNote kind="face" />
          <p className="text-xs text-muted"><Lock /> {t('project.webcam.privacy')}</p>
        </div>
      </div>
    </Dialog>
  );
}

/** Chỗ của ảnh đang được xử lý (làm mờ, mã hóa): hiện ngay khi bấm để người dùng biết máy đã nhận. */
function PendingThumb() {
  return (
    <li data-testid="webcam-pending" className="flex aspect-square items-center justify-center rounded-sm bg-rule/50 text-muted">
      <LoaderCircle className="animate-spin" />
    </li>
  );
}

/** Ảnh vừa chụp, thu nhỏ: đúng ảnh sẽ được lưu vào lớp. */
function ShotThumb({ image }: { readonly image: StoredImage }) {
  const url = useObjectUrl(image);
  return (
    <li>
      <img src={url} alt="" width={48} height={48} className="aspect-square w-full rounded-sm object-cover" />
    </li>
  );
}
