import type { TFunction } from 'i18next';
import type { AuditFinding, AuditParams, AuditReport, CategoryResult } from '@/core/data-audit/types';
import { NOTE_TEXT_MAX_LENGTH } from '@/storage/schemas/notebook';

/** Phần i18next cần để chọn câu theo ngữ cảnh. */
export interface AuditI18n {
  readonly language: string;
  readonly exists: (key: string) => boolean;
}

export type CategoryTextKey = 'ok' | 'why' | 'methodExpert';

/** Câu chữ của phiếu: dùng chung cho bảng phiếu trên trang và bản ghi vào Sổ tay. */
export interface AuditTexts {
  readonly finding: (finding: AuditFinding) => string;
  readonly category: (category: CategoryResult['category'], key: CategoryTextKey) => string;
  /** Một câu tóm tắt nhóm: phát hiện đầu tiên, lý do chưa đo được, hoặc câu "tốt". */
  readonly summary: (result: CategoryResult) => string;
}

/** Số trong lời giải thích viết theo ngôn ngữ đang dùng (5,1 trong tiếng Việt), không nhóm hàng nghìn. */
export function formatParams(params: AuditParams, language: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).map(([k, v]) => [k, typeof v === 'number' ? v.toLocaleString(language, { maximumFractionDigits: 2, useGrouping: false }) : v]),
  );
}

/**
 * Ngữ cảnh thử lần lượt (ví dụ ["audio", "sample"] → khóa *_audio, rồi *_sample);
 * không khóa nào có thì dùng lời gốc (của bảng số).
 */
export function auditTexts(t: TFunction, i18n: AuditI18n, contexts: readonly string[] = []): AuditTexts {
  const ctx = (key: string) => {
    const context = contexts.find((c) => i18n.exists(`${key}_${c}`));
    return context ? { context } : {};
  };
  const say = (key: string, params: AuditParams = {}) => t(key, { ...formatParams(params, i18n.language), ...ctx(key) });
  const finding = (f: AuditFinding) => say(`dataAudit.findings.${f.code}`, f.params);
  const category = (name: CategoryResult['category'], key: CategoryTextKey) => say(`dataAudit.categories.${name}.${key}`);
  const summary = (result: CategoryResult) => {
    const first = result.findings[0];
    if (first !== undefined) return finding(first);
    if (result.skip) return say(`dataAudit.na.${result.skip.reason}`, result.skip.params);
    return category(result.category, 'ok');
  };
  return { finding, category, summary };
}

/**
 * Bản tóm tắt phiếu để ghi vào Sổ tay (in ra và nộp cho giáo viên): kết luận, rồi mỗi nhóm một dòng.
 * Nhóm tốt chỉ ghi trạng thái; nhóm có phát hiện ghi mọi phát hiện; nhóm chưa đo được ghi lý do.
 * Quá giới hạn Sổ tay thì mỗi nhóm chỉ ghi phát hiện đầu tiên, để không nhóm nào bị mất.
 */
export function auditNoteText(report: AuditReport, texts: AuditTexts, t: TFunction): string {
  const head = t('dataAudit.note.heading', { verdict: t(`dataAudit.verdict.${report.verdict}`), measured: t('dataAudit.measured', { measured: report.measured }) });
  const build = (isShort: boolean) => {
    const lines = report.categories.map((c) => {
      const label = `• ${t(`dataAudit.categories.${c.category}.name`)}: ${t(`dataAudit.status.${c.status}`)}`;
      const shown = isShort ? c.findings.slice(0, 1) : c.findings;
      const detail = shown.length > 0 ? shown.map(texts.finding).join(' ') : c.skip ? texts.summary(c) : '';
      return detail ? `${label}. ${detail}` : label;
    });
    return [head, ...lines];
  };
  const full = build(false).join('\n');
  if (full.length <= NOTE_TEXT_MAX_LENGTH) return full;
  // vẫn quá dài (khó xảy ra: 9 dòng, mỗi dòng một câu): bỏ trọn các dòng cuối
  const kept: string[] = [];
  for (const line of build(true)) {
    if ([...kept, line, '…'].join('\n').length > NOTE_TEXT_MAX_LENGTH) return [...kept, '…'].join('\n');
    kept.push(line);
  }
  return kept.join('\n');
}
