import { useTranslation } from 'react-i18next';
import type { Submission } from '@/storage/schemas/assignment';
import { REFLECTION_FIELDS } from '@/storage/schemas/student-work';

interface StudentWorkViewProps {
  readonly submission: Pick<Submission, 'aiUse' | 'reflection'>;
  /** Cấp tiêu đề: 3 ở chi tiết bài nộp, 4 khi nằm trong một mục của hồ sơ học sinh. */
  readonly headingLevel?: 3 | 4;
}

/** Khai báo dùng AI và phiếu phản tư của học sinh (chỉ hiện phần có trong bài nộp). */
export function StudentWorkView({ submission, headingLevel = 3 }: StudentWorkViewProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  const { t } = useTranslation();
  const { aiUse, reflection } = submission;
  if (!aiUse && !reflection) return null;
  return (
    <>
      {aiUse && (
        <div>
          <Heading className="mb-2 font-semibold">{t('grading.detail.aiUse')}</Heading>
          {aiUse.used ? (
            <ul className="space-y-2 text-sm">
              {aiUse.entries.map((entry, i) => (
                <li key={i}>
                  <span className="font-medium">{entry.tool}</span>: {entry.purpose}
                  <span className="block text-xs text-muted">{t('grading.detail.aiUseCheck', { check: entry.check })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">{t('grading.detail.aiUseNone')}</p>
          )}
        </div>
      )}
      {reflection && (
        <div>
          <Heading className="mb-2 font-semibold">{t('grading.detail.reflection')}</Heading>
          <dl className="space-y-2 text-sm">
            {REFLECTION_FIELDS.map((field) => (
              <div key={field}>
                <dt className="font-medium">{t(`classroom.reflection.${field}`)}</dt>
                <dd className="whitespace-pre-wrap">{reflection[field]}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  );
}
