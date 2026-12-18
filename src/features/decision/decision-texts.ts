import type { TFunction } from 'i18next';
import type { DecisionNoteTexts } from './decision-note';

export const formatPercent = (value: number): string => `${Math.round(value * 100)}%`;

/** Câu chữ của bản ghi sổ tay, theo ngôn ngữ đang dùng. */
export function decisionNoteTexts(t: TFunction): DecisionNoteTexts {
  return {
    percent: formatPercent,
    reviewTitle: (threshold) => t('decision.note.reviewTitle', { threshold }),
    reviewSummary: (s) => t('decision.note.reviewSummary', { ...s }),
    reviewLine: (n, machine, confidence, final) => t('decision.note.reviewLine', { n, machine, confidence, final }),
    huntTitle: (s) => t('decision.note.huntTitle', { ...s }),
    huntLine: (n, tried, truth, machine, confidence, fooled) =>
      t(fooled ? 'decision.note.huntLineFooled' : 'decision.note.huntLine', { n, tried, truth, machine, confidence }),
    huntReason: (reason) => t('decision.note.huntReason', { reason }),
  };
}
