import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSubmissionRepository } from '@/storage/repository-context';
import type { StoredSubmission } from '@/storage/repositories/submission-repository';
import { GRADE_COMMENT_MAX_LENGTH, LEVELS, overallLevel } from '@/storage/schemas/grade';
import { getErrorMessage } from '@/ui/error-message';

interface LevelGradeFormProps {
  readonly submission: StoredSubmission;
  readonly onSaved: (updated: StoredSubmission) => void;
}

type Status = { readonly kind: 'idle' | 'busy' | 'saved' } | { readonly kind: 'error'; readonly message: string };

const LEVELS_HIGH_FIRST = [...LEVELS].reverse();

/** Chấm theo mức: mỗi tiêu chí chọn 1 trong 3 mức, mức chung tự gợi ý, nhận xét là phần chính. */
export function LevelGradeForm({ submission, onSaved }: LevelGradeFormProps) {
  const { t } = useTranslation();
  const repo = useSubmissionRepository();
  const { rubric } = submission.submission.assignment;
  const [scores, setScores] = useState<(number | null)[]>([...submission.grade.scores]);
  const [comment, setComment] = useState(submission.grade.comment);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const overall = overallLevel(scores);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus({ kind: 'busy' });
    try {
      const updated = await repo.saveGrade(submission.id, { scores, comment });
      onSaved(updated);
      setStatus({ kind: 'saved' });
    } catch (err: unknown) {
      setStatus({ kind: 'error', message: t('grading.detail.saveError', { message: getErrorMessage(err) }) });
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} aria-labelledby="grade-title" className="space-y-3">
      <h3 id="grade-title" className="font-semibold">{t('grading.detail.levelsTitle')}</h3>
      {rubric.map((c, i) => (
        <fieldset key={i} className="space-y-1 rounded border border-rule p-2">
          <legend className="px-1 text-sm font-medium">{c.criterion}</legend>
          {LEVELS_HIGH_FIRST.map((level) => {
            const description = c.levels?.[level - 1] ?? '';
            return (
              <label key={level} className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name={`level-${i}`}
                  className="mt-1"
                  checked={scores[i] === level}
                  onChange={() => {
                    setScores((current) => current.map((s, j) => (j === i ? level : s)));
                    setStatus({ kind: 'idle' });
                  }}
                />
                <span>
                  {t(`grading.levels.${level}`)}
                  {description && <span className="block text-xs text-muted">{description}</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
      ))}
      <div className="rounded bg-surface p-2" data-testid="grade-overall">
        <p className="text-sm font-semibold">
          {t('grading.detail.overall')}: {overall === null ? '–' : t(`grading.levels.${overall}`)}
        </p>
        <p className="text-xs text-muted">{t('grading.detail.overallHint')}</p>
      </div>
      <div>
        <label htmlFor="grade-comment" className="mb-1 block text-sm font-medium">{t('grading.detail.comment')}</label>
        <textarea
          id="grade-comment"
          value={comment}
          maxLength={GRADE_COMMENT_MAX_LENGTH}
          rows={4}
          onChange={(e) => {
            setComment(e.target.value);
            setStatus({ kind: 'idle' });
          }}
          className="w-full rounded border border-rule bg-paper p-2 text-sm"
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={status.kind === 'busy'}>
        {status.kind === 'busy' ? t('grading.detail.saving') : t('grading.detail.saveLevels')}
      </button>
      <p role="status" className="text-sm text-accent empty:hidden">{status.kind === 'saved' ? t('grading.detail.savedLevels') : ''}</p>
      <p role="alert" className="text-sm text-danger empty:hidden">{status.kind === 'error' ? status.message : ''}</p>
    </form>
  );
}
