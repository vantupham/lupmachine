import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NaiveBayesModel } from '@/core/text/naive-bayes';
import { frequentWords, rowSums } from '@/core/train-steps/naive-bayes-steps';
import { ModePanel } from '@/features/studio/vector/ModePanel';
import { VectorStepper } from '@/features/studio/vector/VectorStepper';
import { CountStage, ScoreStage, SmoothStage } from './NaiveBayesStages';

/** Số từ hay gặp nhất hiện trong bảng đếm. */
const SHOWN_WORDS = 8;

export interface CountRows {
  /** Số lần mỗi từ trong từng câu Huấn luyện (đúng dữ liệu mô hình đếm). */
  readonly trainRows: readonly (readonly number[])[];
  readonly testRows: readonly (readonly number[])[];
}

export interface NaiveBayesGrowthProps {
  readonly model: NaiveBayesModel;
  /** Mã hóa các câu thành hàng số đếm: chỉ gọi khi em mở khung (bộ từ vựng lớn thì tốn bộ nhớ). */
  readonly loadRows: () => CountRows;
  readonly trainYs: readonly number[];
  readonly testYs: readonly number[];
  readonly classNames: readonly string[];
  readonly terms: readonly string[];
  readonly trainLabel: (index: number) => string;
  readonly testLabel: (index: number) => string;
}

export interface NaiveBayesView extends Omit<NaiveBayesGrowthProps, 'loadRows'>, CountRows {
  /** Tổng số từ của từng câu Huấn luyện. */
  readonly sums: readonly number[];
  /** Các từ hay gặp nhất (vị trí trong bộ từ vựng). */
  readonly words: readonly number[];
}

/** Bước 4 (Naive Bayes): không có vòng lặp. Máy đếm từ theo lớp, làm trơn, rồi cộng log xác suất của một câu. */
export function NaiveBayesGrowth(props: NaiveBayesGrowthProps) {
  const { t } = useTranslation();
  return (
    <ModePanel title={t('growth.nb.title')} testId="nb-growth">
      <NaiveBayesSteps {...props} />
    </ModePanel>
  );
}

function NaiveBayesSteps({ loadRows, ...props }: NaiveBayesGrowthProps) {
  const { t } = useTranslation();
  const [stage, setStage] = useState(0);
  const prepared = useMemo(() => {
    const rows = loadRows();
    return { ...rows, sums: rowSums(rows.trainRows), words: frequentWords(rows.trainRows, SHOWN_WORDS) };
  }, [loadRows]);
  if (prepared.trainRows.length === 0 || prepared.trainRows[0]?.length !== props.terms.length) return null;
  const view: NaiveBayesView = { ...props, ...prepared };
  return (
    <div className="space-y-3 text-sm" data-testid="nb-steps">
      <p className="text-muted">{t('growth.nb.lead')}</p>
      <VectorStepper
        label={t('growth.nb.title')}
        index={stage}
        onIndexChange={setStage}
        stages={[
          { key: 'count', title: t('growth.nb.count.title'), body: <CountStage {...view} /> },
          { key: 'smooth', title: t('growth.nb.smooth.title'), body: <SmoothStage {...view} /> },
          { key: 'score', title: t('growth.nb.score.title'), body: <ScoreStage {...view} /> },
        ]}
      />
    </div>
  );
}
