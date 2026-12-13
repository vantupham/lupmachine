import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageShareButton } from '@/app/share/ShareButton';
import { getErrorMessage } from '@/ui/error-message';
import { ModelRunner } from './ModelRunner';
import { openModelPackage, type OpenedPackage } from './open-package';

/** Trang "Chạy mô hình": mở gói mô hình đã tải về, thử ngay và gửi kết quả tới mạch. Tệp không rời khỏi máy. */
export function RunnerPage() {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<{ readonly id: number; readonly pkg: OpenedPackage } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async (picked: File) => {
    setBusy(true);
    setError(null);
    try {
      const pkg = openModelPackage(picked.name, new Uint8Array(await picked.arrayBuffer()));
      setOpened((prev) => ({ id: (prev?.id ?? 0) + 1, pkg }));
    } catch (err: unknown) {
      setError(t('runner.error', { message: getErrorMessage(err) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="max-w-3xl space-y-2">
        <h1 className="font-display text-4xl font-bold">{t('runner.title')}</h1>
        <p className="text-lg text-muted">{t('runner.lead')}</p>
        <PageShareButton />
      </header>
      <section className="space-y-2">
        <label className={`btn btn-primary cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          {busy ? t('runner.opening') : t('runner.open')}
          <input
            type="file"
            accept=".zip,.json,application/zip,application/json"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) void open(picked);
            }}
          />
        </label>
        <p className="text-sm text-muted">{t('runner.openHint')}</p>
        <p className="text-sm text-muted">{t('runner.privacy')}</p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </section>
      {opened && <ModelRunner key={opened.id} opened={opened.pkg} />}
    </div>
  );
}
