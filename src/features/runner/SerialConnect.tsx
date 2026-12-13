import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createSerialSender, serialSupported, type SerialSender, type SerialStatus } from '@/runtime/serial';
import type { RunnerOutput } from './runner-output';

/** Nút "Kết nối mạch": gửi kết quả (khi đổi) tới micro:bit, Yolo:Bit, Arduino qua Web Serial. */
export function SerialConnect({ output }: { readonly output: RunnerOutput | null }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<SerialStatus>({ state: 'idle' });
  const senderRef = useRef<SerialSender | null>(null);

  useEffect(() => {
    const sender = createSerialSender(setStatus);
    senderRef.current = sender;
    return () => sender.disconnect();
  }, []);

  useEffect(() => {
    if (output?.kind === 'class') senderRef.current?.send({ slug: output.slug });
    else if (output?.kind === 'value') senderRef.current?.send({ value: output.value });
  }, [output]);

  const isConnected = status.state === 'waiting' || status.state === 'sent';
  const message =
    status.state === 'sent'
      ? t('runner.serial.sent', { message: status.message })
      : status.state === 'failed' || status.state === 'lost'
        ? t(`runner.serial.${status.state}`, { error: status.error })
        : t(`runner.serial.${status.state}`);

  return (
    <section aria-labelledby="runner-serial-title" className="lab-card space-y-2 p-4">
      <h2 id="runner-serial-title" className="font-semibold">
        {t('runner.serial.title')}
      </h2>
      <p className="text-sm text-muted">{t('runner.serial.hint')}</p>
      {serialSupported() ? (
        <>
          <button
            type="button"
            className="btn btn-primary text-sm"
            disabled={status.state === 'connecting'}
            onClick={() => (isConnected ? senderRef.current?.disconnect() : void senderRef.current?.connect())}
          >
            {isConnected ? t('runner.serial.disconnect') : t('runner.serial.connect')}
          </button>
          <p role="status" className="text-sm">
            {message}
          </p>
        </>
      ) : (
        <p className="text-sm text-warning">{t('runner.serial.unsupported')}</p>
      )}
    </section>
  );
}
