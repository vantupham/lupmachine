import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { knnClassify } from '@/core/algorithms/knn';
import { distanceSteps } from '@/core/train-steps/knn-sample';
import { formatReadable } from '@/features/studio/vector/format';
import { ModePanel } from '@/features/studio/vector/ModePanel';
import { VectorStepper } from '@/features/studio/vector/VectorStepper';
import { SamplePicker, SHOWN_TERMS } from './SampleFollow';
import { DistanceStage, StoreStage, VoteStage, type KnnView } from './KnnStages';

export interface KnnGrowthProps {
  /** Đúng các vector mà máy đo khoảng cách (đã chuẩn hóa với bảng số, dB gốc với âm thanh…). */
  readonly trainXs: readonly (readonly number[])[];
  readonly trainYs: readonly number[];
  readonly testXs: readonly (readonly number[])[];
  readonly testYs: readonly number[];
  readonly k: number;
  /** Có tên lớp: phân loại (bỏ phiếu). Không có: hồi quy (lấy trung bình), khi đó cần `target`. */
  readonly classNames?: readonly string[] | undefined;
  readonly target?: string | undefined;
  readonly featureNames: readonly string[];
  readonly trainLabel: (index: number) => string;
  readonly testLabel: (index: number) => string;
}

/** Bước 4 (k-NN): không có vòng lặp. Máy chỉ ghi nhớ, rồi đo khoảng cách từng ô và bỏ phiếu. */
export function KnnGrowth(props: KnnGrowthProps) {
  const { t } = useTranslation();
  return (
    <ModePanel title={t('growth.knn.title')} testId="knn-growth">
      <KnnSteps {...props} />
    </ModePanel>
  );
}

function KnnSteps(props: KnnGrowthProps) {
  const { trainXs, trainYs, testXs, testYs, k, classNames, target, testLabel } = props;
  const { t, i18n } = useTranslation();
  const [stage, setStage] = useState(0);
  // chọn lại mẫu đầu khi dữ liệu đổi (huấn luyện lại với dữ liệu khác)
  const [pick, setPick] = useState({ testXs, index: 0 });
  const at = Math.min(pick.testXs === testXs ? pick.index : 0, testXs.length - 1);
  const query = testXs[at];
  const isClassification = classNames !== undefined;
  const numClasses = classNames?.length ?? 1;
  const result = useMemo(() => {
    if (!query || trainXs.length === 0 || query.length !== trainXs[0]?.length) return null;
    const ys = isClassification ? trainYs : trainYs.map(() => 0);
    return knnClassify(trainXs, ys, numClasses, query, Math.min(k, trainXs.length));
  }, [query, trainXs, trainYs, isClassification, numClasses, k]);
  const fmt = useCallback((v: number, digits = 3) => formatReadable(v, i18n.language, digits), [i18n.language]);
  const outcome = useCallback(
    (y: number) => (classNames ? (classNames[y] ?? '') : t('growth.knn.targetValue', { target, value: fmt(y) })),
    [classNames, t, target, fmt],
  );
  if (!query || !result) return null;
  const nearest = result.neighbors[0];
  const nearestX = nearest ? trainXs[nearest.index] : undefined;
  if (!nearest || !nearestX) return null;
  const view: KnnView = {
    ...props,
    query,
    queryLabel: testLabel(at),
    actual: testYs[at] ?? 0,
    result,
    distance: distanceSteps(query, nearestX, SHOWN_TERMS),
    nearestX,
    fmt,
    outcome,
  };
  return (
    <div className="space-y-3 text-sm" data-testid="knn-steps">
      <p className="text-muted">{t('growth.knn.lead')}</p>
      {stage > 0 && (
        <SamplePicker
          label={t('growth.knn.pick')}
          value={at}
          count={testXs.length}
          labelOf={testLabel}
          onChange={(index) => setPick({ testXs, index })}
          deps={[testLabel]}
        />
      )}
      <VectorStepper
        label={t('growth.knn.title')}
        index={stage}
        onIndexChange={setStage}
        stages={[
          { key: 'store', title: t('growth.knn.store.title'), body: <StoreStage view={view} /> },
          { key: 'distance', title: t('growth.knn.distance.title'), body: <DistanceStage view={view} /> },
          { key: 'vote', title: t(isClassification ? 'growth.knn.vote.title' : 'growth.knn.vote.averageTitle'), body: <VoteStage view={view} /> },
        ]}
      />
    </div>
  );
}
