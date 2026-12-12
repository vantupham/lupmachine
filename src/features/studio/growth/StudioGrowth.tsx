import { useCallback, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FEATURE_LENGTH, AUDIO } from '@/core/audio/features';
import type { TrainedVectorModel, VectorData } from '@/core/ml/vector-classifier';
import { keypointNames, type PoseKind } from '@/core/pose/features';
import type { TrainedModel } from '@/core/tabular/models';
import type { PreparedData } from '@/core/tabular/prepare';
import { encodeText, type TextData, type TrainedText } from '@/core/text/text-model';
import { KnnGrowth } from './KnnGrowth';
import { LinearGrowth } from './LinearGrowth';
import { LogisticGrowth } from './LogisticGrowth';
import { NaiveBayesGrowth } from './NaiveBayesGrowth';
import { TreeGrowth } from './TreeGrowth';
import { WordWeights } from './WordWeights';

/**
 * Bảng số: cây mọc từng nút, các vòng lặp của hồi quy logistic (trên dữ liệu đã chuẩn hóa, như khi huấn luyện),
 * một dòng đi qua hồi quy tuyến tính (giá trị gốc), hoặc k-NN ghi nhớ và bỏ phiếu (dữ liệu đã chuẩn hóa).
 */
export function TabularGrowth({ trained, data, c }: { readonly trained: TrainedModel; readonly data: PreparedData; readonly c: number }) {
  const { t } = useTranslation();
  const rowLabel = useCallback((i: number) => t('growth.sample.row', { n: data.train.rowNumbers[i] ?? i + 1 }), [t, data]);
  const testRowLabel = useCallback((i: number) => t('growth.sample.row', { n: data.test.rowNumbers[i] ?? i + 1 }), [t, data]);
  if (trained.kind === 'tree') {
    return <TreeGrowth tree={trained.tree} xs={data.train.raw} ys={data.train.y} featureNames={data.featureNames} classNames={data.classNames} />;
  }
  if (trained.kind === 'logistic') {
    return <LogisticGrowth xs={data.train.scaled} ys={data.train.y} numClasses={data.classNames.length} c={c} classNames={data.classNames} featureNames={data.featureNames} sampleLabel={rowLabel} />;
  }
  if (trained.kind === 'linear') {
    return <LinearGrowth model={trained.model} xs={data.train.raw} ys={data.train.y} featureNames={data.featureNames} target={data.target} sampleLabel={rowLabel} />;
  }
  if (trained.kind === 'knn' || trained.kind === 'knn-regression') {
    return (
      <KnnGrowth
        trainXs={trained.train.scaled}
        trainYs={trained.train.y}
        testXs={data.test.scaled}
        testYs={data.test.y}
        k={trained.k}
        classNames={trained.kind === 'knn' ? data.classNames : undefined}
        target={data.target}
        featureNames={data.featureNames}
        trainLabel={rowLabel}
        testLabel={testRowLabel}
      />
    );
  }
  return null;
}

/** Văn bản: các vòng lặp của hồi quy logistic trên TF-IDF, hoặc Naive Bayes đếm từ một lần (không có vòng lặp). */
export function TextGrowth({ trained, data, c }: { readonly trained: TrainedText | null; readonly data: TextData; readonly c: number }) {
  const xs = useMemo(() => (trained?.kind === 'logistic' ? data.train.texts.map((text) => encodeText(data, text).tfidf) : null), [trained, data]);
  // chỉ mã hóa khi em mở khung Naive Bayes
  const loadRows = useCallback(
    () => ({ trainRows: data.train.texts.map((text) => encodeText(data, text).counts), testRows: data.test.texts.map((text) => encodeText(data, text).counts) }),
    [data],
  );
  const textLabel = useCallback((i: number) => quote(data.train.texts[i] ?? ''), [data]);
  const testTextLabel = useCallback((i: number) => quote(data.test.texts[i] ?? ''), [data]);
  if (trained?.kind === 'naive-bayes') {
    return (
      <NaiveBayesGrowth
        model={trained.model}
        loadRows={loadRows}
        trainYs={data.train.y}
        testYs={data.test.y}
        classNames={data.classNames}
        terms={data.vocab.terms}
        trainLabel={textLabel}
        testLabel={testTextLabel}
      />
    );
  }
  if (!xs) return null;
  return (
    <LogisticGrowth
      xs={xs}
      ys={data.train.y}
      numClasses={data.classNames.length}
      c={c}
      classNames={data.classNames}
      featureNames={data.vocab.terms}
      renderRow={(row, _cls, title) => <WordWeights weights={row} terms={data.vocab.terms} label={title} />}
      sampleLabel={textLabel}
    />
  );
}

/** Âm thanh / tư thế: các vòng lặp của hồi quy logistic trên đặc trưng đã chuẩn hóa, hoặc k-NN trên đúng vector nó đo. */
export function VectorGrowth({ trained, data, c, featureNames, renderRow, sampleNoun }: {
  readonly trained: TrainedVectorModel | null;
  readonly data: VectorData;
  readonly c: number;
  readonly featureNames: readonly string[];
  /** Hình dạng tự nhiên của một hàng trọng số (ảnh phổ, khung xương). */
  readonly renderRow?: (row: readonly number[], cls: number, title: string) => ReactNode;
  /** Gọi một mẫu là gì khi chọn để theo dõi: đoạn âm hay tư thế. */
  readonly sampleNoun: 'clip' | 'pose';
}) {
  const { t } = useTranslation();
  const vectorLabel = useCallback((i: number) => t(`growth.sample.${sampleNoun}`, { n: i + 1 }), [t, sampleNoun]);
  const testVectorLabel = useCallback((i: number) => t(`growth.knn.test.${sampleNoun}`, { n: i + 1 }), [t, sampleNoun]);
  if (trained?.kind === 'knn') {
    return (
      <KnnGrowth
        trainXs={trained.train.raw}
        trainYs={trained.train.ys}
        testXs={data.test.raw}
        testYs={data.test.ys}
        k={trained.k}
        classNames={data.classNames}
        featureNames={featureNames}
        trainLabel={vectorLabel}
        testLabel={testVectorLabel}
      />
    );
  }
  if (trained?.kind !== 'logistic') return null;
  return (
    <LogisticGrowth
      xs={data.train.xs}
      ys={data.train.ys}
      numClasses={data.classNames.length}
      c={c}
      classNames={data.classNames}
      featureNames={featureNames}
      renderRow={renderRow}
      sampleLabel={vectorLabel}
    />
  );
}

const QUOTE_LENGTH = 40;

/** Câu ngắn gọn để chọn trong danh sách. */
function quote(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return `"${flat.length > QUOTE_LENGTH ? `${flat.slice(0, QUOTE_LENGTH - 1)}…` : flat}"`;
}

/** Tên 160 đặc trưng âm thanh: số thứ s·40 + m là "dải m, phần s". */
export function useAudioFeatureNames(): string[] {
  const { t } = useTranslation();
  return useMemo(
    () => Array.from({ length: FEATURE_LENGTH }, (_, i) => t('growth.audioFeature', { band: (i % AUDIO.nMels) + 1, part: Math.floor(i / AUDIO.nMels) + 1 })),
    [t],
  );
}

/** Tên đặc trưng tư thế: mỗi khớp hai số x, y. */
export function usePoseFeatureNames(kind: PoseKind): string[] {
  const { t } = useTranslation();
  return useMemo(() => keypointNames(kind).flatMap((id) => [`${t(`pose.joints.${id}`)} x`, `${t(`pose.joints.${id}`)} y`]), [kind, t]);
}
