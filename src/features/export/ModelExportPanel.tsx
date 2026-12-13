/**
 * Bước 6: "Mang mô hình ra ngoài" — tải gói mô hình (.zip) để dùng ở trang web riêng, Python, bo mạch…
 * Thẻ mô hình chỉ được NHẮC (không bắt buộc); mô hình chứa dữ liệu Huấn luyện (k-NN) cần xác nhận trước khi tải.
 */
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { ExportMeta } from '@/core/model-export/export-model';
import type { ModelFile } from '@/core/model-export/schema';
import { useModelCardRepository } from '@/storage/repository-context';
import { isModelCardComplete, pickModelCardFields, type ModelCardFields } from '@/storage/schemas/model-card';
import { downloadBytes } from '@/ui/download';
import { getErrorMessage } from '@/ui/error-message';
import { version as appVersion } from '../../../package.json';

interface ModelExportPanelProps {
  readonly projectId: string;
  readonly projectName: string;
  /**
   * Dựng nội dung lup-model.json khi bấm nút (mô hình đang hiển thị).
   * Có thể trả về Promise: nơi gọi nạp động mã xuất để không làm nặng lần tải trang đầu.
   */
  readonly build: (meta: ExportMeta) => ModelFile | Promise<ModelFile>;
  /** Mô hình mang theo dữ liệu Huấn luyện (k-NN): cần xác nhận trước khi tải. */
  readonly includesTrainingData: boolean;
}

type Status = { readonly kind: 'working' } | { readonly kind: 'done'; readonly size: number } | { readonly kind: 'error'; readonly message: string };

const BYTES_PER_KB = 1024;

/** Thẻ mô hình của dự án; undefined khi đang đọc. Lỗi đọc thì coi như chưa có thẻ. */
function useModelCard(projectId: string): ModelCardFields | null | undefined {
  const cards = useModelCardRepository();
  const [state, setState] = useState<{ id: string; card: ModelCardFields | null } | null>(null);
  useEffect(() => {
    let isActive = true;
    cards.get(projectId).then(
      (card) => isActive && setState({ id: projectId, card: card && pickModelCardFields(card) }),
      () => isActive && setState({ id: projectId, card: null }),
    );
    return () => {
      isActive = false;
    };
  }, [cards, projectId]);
  return state?.id === projectId ? state.card : undefined;
}

export function ModelExportPanel({ projectId, projectName, build, includesTrainingData }: ModelExportPanelProps) {
  const { t } = useTranslation();
  const card = useModelCard(projectId);
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const confirmId = useId();
  const blocked = includesTrainingData && !confirmed;

  const handleExport = async () => {
    setStatus({ kind: 'working' });
    try {
      const file = await build({ project: projectName, appVersion, createdAt: new Date().toISOString() });
      // Thư viện chạy (~100 kB) và phần ráp gói (README, trang chạy, predict.py) chỉ tải khi bấm nút.
      const [{ default: runtime }, { buildModelPackage, packageFileName }] = await Promise.all([
        import('virtual:lup-runtime'),
        import('@/core/model-export/package/build-package'),
      ]);
      const zip = buildModelPackage({ file, runtime, modelCard: card ?? null });
      downloadBytes(packageFileName(projectName), zip);
      setStatus({ kind: 'done', size: zip.length });
    } catch (error: unknown) {
      setStatus({ kind: 'error', message: getErrorMessage(error) });
    }
  };

  return (
    <section aria-labelledby="model-export-title" className="lab-card space-y-3 p-4">
      <h3 id="model-export-title" className="font-semibold">{t('export.model.title')}</h3>
      <p className="text-sm text-muted">{t('export.model.description')}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>{t('export.model.itemPage')}</li>
        <li>{t('export.model.itemCode')}</li>
        <li>{t('export.model.itemReadme')}</li>
      </ul>
      {card !== undefined && !isModelCardComplete(card) && (
        <p role="note" className="text-sm text-warning">
          {t('export.model.cardReminder')}{' '}
          <Link to={`/studio/${projectId}/the-mo-hinh`} className="underline">{t('export.model.cardLink')}</Link>
        </p>
      )}
      {includesTrainingData && (
        <label htmlFor={confirmId} className="flex items-start gap-2 text-sm">
          <input id={confirmId} type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>{t('export.model.trainingDataConfirm')}</span>
        </label>
      )}
      <button type="button" className="btn btn-primary" disabled={blocked || card === undefined || status?.kind === 'working'} onClick={() => void handleExport()}>
        {t('export.model.download')}
      </button>
      {status?.kind === 'done' && (
        <p role="status" className="text-sm text-accent">
          {t('export.model.done', { size: Math.max(1, Math.round(status.size / BYTES_PER_KB)).toLocaleString('vi') })}
        </p>
      )}
      {status?.kind === 'error' && <p role="alert" className="text-sm text-danger">{t('export.model.error', { message: status.message })}</p>}
      <p className="text-xs text-muted">{t('export.model.privacy')}</p>
    </section>
  );
}
