import { useTranslation } from 'react-i18next';
import {
  EMPTY_AI_ENTRY,
  REFLECTION_FIELDS,
  STUDENT_WORK_LIMITS,
  type AiUseDraft,
  type Reflection,
} from '@/storage/schemas/student-work';
import { Plus, X } from '@/ui/icons';

interface AiUseFieldsProps {
  readonly value: AiUseDraft;
  readonly readOnly: boolean;
  readonly onChange: (value: AiUseDraft) => void;
}

type EntryField = keyof typeof EMPTY_AI_ENTRY;
const ENTRY_FIELDS: readonly { readonly field: EntryField; readonly max: number }[] = [
  { field: 'tool', max: STUDENT_WORK_LIMITS.tool },
  { field: 'purpose', max: STUDENT_WORK_LIMITS.purpose },
  { field: 'check', max: STUDENT_WORK_LIMITS.check },
];

/** Khai báo dùng AI: chọn có / không; có thì ghi từng công cụ, dùng vào việc gì, kiểm chứng ra sao. */
export function AiUseFields({ value, readOnly, onChange }: AiUseFieldsProps) {
  const { t } = useTranslation();
  const setEntry = (index: number, field: EntryField, text: string) =>
    onChange({ ...value, entries: value.entries.map((e, i) => (i === index ? { ...e, [field]: text } : e)) });
  const choose = (used: boolean) =>
    // Chọn "có" lần đầu thì mở sẵn một mục để điền.
    onChange({ used, entries: used && value.entries.length === 0 ? [{ ...EMPTY_AI_ENTRY }] : value.entries });

  return (
    <fieldset className="space-y-3" aria-describedby="ai-use-lead">
      <legend className="text-lg font-semibold">{t('classroom.aiUse.title')}</legend>
      <p id="ai-use-lead" className="text-sm text-muted">
        {t('classroom.aiUse.lead')} {t('classroom.aiUse.note')}
      </p>
      <div className="flex flex-wrap gap-2">
        {([false, true] as const).map((used) => (
          <label key={String(used)} className={`flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm ${value.used === used ? 'border-primary' : 'border-rule'}`}>
            <input type="radio" name="ai-use-used" checked={value.used === used} disabled={readOnly} onChange={() => choose(used)} />
            {t(used ? 'classroom.aiUse.usedYes' : 'classroom.aiUse.usedNo')}
          </label>
        ))}
      </div>
      {value.used === true && (
        <ol className="space-y-3">
          {value.entries.map((entry, i) => {
            const n = i + 1;
            return (
              <li key={i} className="space-y-2 rounded border border-rule p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{t('classroom.aiUse.entry', { n })}</span>
                  <button
                    type="button"
                    aria-label={t('classroom.aiUse.remove', { n })}
                    disabled={readOnly || value.entries.length <= 1}
                    onClick={() => onChange({ ...value, entries: value.entries.filter((_, j) => j !== i) })}
                    className="btn btn-ghost px-2 py-1 text-sm"
                  >
                    <X />
                  </button>
                </div>
                {ENTRY_FIELDS.map(({ field, max }) => (
                  <div key={field}>
                    <label htmlFor={`ai-use-${i}-${field}`} className="mb-1 block text-sm">{t(`classroom.aiUse.${field}`)}</label>
                    <input
                      id={`ai-use-${i}-${field}`}
                      value={entry[field]}
                      readOnly={readOnly}
                      maxLength={max}
                      placeholder={t(`classroom.aiUse.${field}Placeholder`)}
                      onChange={(e) => setEntry(i, field, e.target.value)}
                      className="w-full rounded border border-rule bg-paper px-3 py-2"
                    />
                  </div>
                ))}
              </li>
            );
          })}
        </ol>
      )}
      {value.used === true && value.entries.length < STUDENT_WORK_LIMITS.aiTools && (
        <button type="button" disabled={readOnly} onClick={() => onChange({ ...value, entries: [...value.entries, { ...EMPTY_AI_ENTRY }] })} className="btn btn-ghost text-sm">
          <Plus /> {t('classroom.aiUse.add')}
        </button>
      )}
    </fieldset>
  );
}

interface ReflectionFieldsProps {
  readonly value: Reflection;
  readonly readOnly: boolean;
  readonly onChange: (value: Reflection) => void;
}

/** Phiếu phản tư: mong đợi trước khi làm, kết quả thực tế, lần sau sẽ thay đổi gì. */
export function ReflectionFields({ value, readOnly, onChange }: ReflectionFieldsProps) {
  const { t } = useTranslation();
  return (
    <fieldset className="space-y-3" aria-describedby="reflection-lead">
      <legend className="text-lg font-semibold">{t('classroom.reflection.title')}</legend>
      <p id="reflection-lead" className="text-sm text-muted">{t('classroom.reflection.lead')}</p>
      {REFLECTION_FIELDS.map((field) => (
        <div key={field}>
          <label htmlFor={`reflection-${field}`} className="mb-1 block font-medium">{t(`classroom.reflection.${field}`)}</label>
          <textarea
            id={`reflection-${field}`}
            value={value[field]}
            readOnly={readOnly}
            maxLength={STUDENT_WORK_LIMITS.reflection}
            rows={3}
            onChange={(e) => onChange({ ...value, [field]: e.target.value })}
            className="w-full rounded border border-rule bg-paper p-2"
          />
        </div>
      ))}
    </fieldset>
  );
}
