import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { estimateTrainCost, LED_WATTS, powerOfTen } from '@/core/experiments/train-cost';
import { Zap } from '@/ui/icons';

const MS_PER_SECOND = 1000;
/** Các bậc có tên riêng (nghìn, triệu, tỉ…), theo lũy thừa của 10. */
const SCALE_POWERS = [3, 6, 9, 12, 15, 18] as const;

function formatNumber(value: number, language: string): string {
  return new Intl.NumberFormat(language, { maximumSignificantDigits: 2 }).format(value);
}

/** Thời gian: dưới 1 giây ghi bằng ms, từ 1 giây ghi bằng giây. */
export function formatTrainTime(t: TFunction, ms: number, language: string): string {
  return ms < MS_PER_SECOND
    ? t('trials.cost.ms', { value: formatNumber(ms, language) })
    : t('trials.cost.seconds', { value: formatNumber(ms / MS_PER_SECOND, language) });
}

/** Năng lượng: chọn đơn vị Wh, mWh hoặc µWh để con số không quá nhỏ. */
function formatEnergy(wh: number, language: string): string {
  if (wh >= 1) return `${formatNumber(wh, language)} Wh`;
  if (wh >= 1e-3) return `${formatNumber(wh * 1e3, language)} mWh`;
  return `${formatNumber(wh * 1e6, language)} µWh`;
}

/** "hàng trăm nghìn tỉ" / "hundreds of trillions": đọc được độ lớn mà không cần lũy thừa. */
export function describeTimes(t: TFunction, times: number, language: string): string {
  const power = powerOfTen(times);
  const scale = [...SCALE_POWERS].reverse().find((p) => p <= power);
  if (scale === undefined) return formatNumber(times, language);
  return t(`trials.cost.digits.${power - scale}`, { unit: t(`trials.cost.scale.${scale}`) });
}

interface TrainCostNoteProps {
  /** Thời gian huấn luyện đo được (ms). */
  readonly ms: number;
  /** Ghi chú riêng của studio (vd. phần chưa tính vào thời gian). */
  readonly note?: string;
}

/** Sau khi huấn luyện: lần này tốn bao nhiêu thời gian và điện, so với một mô hình ngôn ngữ lớn. */
export function TrainCostNote({ ms, note }: TrainCostNoteProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const cost = estimateTrainCost(ms);
  return (
    <div className="space-y-1 border-l-4 border-warning pl-3 text-sm" data-testid="train-cost">
      <p className="font-semibold">
        <Zap /> {t('trials.cost.title')}
      </p>
      <p>
        {t('trials.cost.summary', {
          time: formatTrainTime(t, ms, language),
          energy: formatEnergy(cost.wh, language),
          watts: LED_WATTS,
          led: formatNumber(cost.ledSeconds, language),
        })}
      </p>
      <details>
        <summary className="cursor-pointer text-primary">{t('trials.cost.compareTitle')}</summary>
        <div className="mt-1 space-y-1">
          <p data-testid="train-cost-compare">{t('trials.cost.compareBody', { times: describeTimes(t, cost.largeModelTimes, language) })}</p>
          <p>{t('trials.cost.why')}</p>
        </div>
      </details>
      {note && <p className="text-xs text-muted" data-testid="train-cost-note">{note}</p>}
      <p className="text-xs text-muted">{t('trials.cost.estimateNote')}</p>
    </div>
  );
}
