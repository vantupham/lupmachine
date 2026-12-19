import type { TFunction } from 'i18next';

export interface ScoreText {
  /** Số liệu của chặng chấm điểm. */
  readonly detail: string;
  /** Câu kết quả khi xong. */
  readonly result: string;
}

/** Ngưỡng xác suất để Lớp nhỏ nói "máy khá chắc" / "máy đoán nhưng chưa chắc lắm". */
export const SURE_PROBABILITY = 0.8;
export const MAYBE_PROBABILITY = 0.5;

export type YoungLevel = 'all' | 'most' | 'half' | 'few';
/** Ngưỡng điểm (0–1) của từng mức lời, từ cao xuống thấp. */
const YOUNG_LEVELS: readonly (readonly [YoungLevel, number])[] = [['all', 0.9], ['most', 0.7], ['half', 0.4]];

/** Điểm 0–1 thành một mức nói bằng lời (gần như tất cả, phần lớn, khoảng một nửa, còn ít). */
export function youngLevelOf(score: number): YoungLevel {
  return YOUNG_LEVELS.find(([, min]) => score >= min)?.[0] ?? 'few';
}

/** Lớp nhỏ: kết quả bằng lời, không có con số. */
export function youngScore(t: TFunction, score: number, kind: 'accuracy' | 'r2' = 'accuracy'): ScoreText {
  const level = t(`project.quick.young.${kind}Levels.${youngLevelOf(score)}`);
  return { detail: t(`project.quick.young.${kind}Detail`, { level }), result: t(`project.quick.young.${kind}Done`, { level }) };
}

/** Theo độ chính xác: ưu tiên phần Kiểm tra, không có thì phần Huấn luyện. Lớp nhỏ: sao thay cho phần trăm. */
export function accuracyScore(t: TFunction, testAccuracy: number | null, trainAccuracy: number | null, isYoung = false): ScoreText | null {
  const accuracy = testAccuracy ?? trainAccuracy;
  if (accuracy === null) return null;
  if (isYoung) return youngScore(t, accuracy);
  const options = {
    percent: Math.round(accuracy * 100),
    split: t(testAccuracy === null ? 'project.quick.vector.splitTrain' : 'project.quick.vector.splitTest'),
  };
  return { detail: t('project.quick.vector.scoreDetail', options), result: t('project.quick.vector.done', options) };
}

/** Theo R² (hồi quy): ưu tiên phần Kiểm tra; số thập phân theo ngôn ngữ đang dùng. Lớp nhỏ: sao. */
export function r2Score(t: TFunction, language: string, testR2: number | null, trainR2: number | null, isYoung = false): ScoreText | null {
  const r2 = testR2 ?? trainR2;
  if (r2 === null) return null;
  if (isYoung) return youngScore(t, r2, 'r2');
  const options = {
    r2: r2.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    split: t(testR2 === null ? 'project.quick.vector.splitTrain' : 'project.quick.vector.splitTest'),
  };
  return { detail: t('project.quick.vector.r2Detail', options), result: t('project.quick.vector.r2Done', options) };
}
