import { useTranslation } from 'react-i18next';
import { ASSIGNMENT_LIMITS, rubricTotal, type GradingMode, type RubricCriterion } from '@/storage/schemas/assignment';
import { LEVEL_COUNT, LEVELS } from '@/storage/schemas/grade';
import { Plus, X } from '@/ui/icons';

interface RubricEditorProps {
  readonly rubric: readonly RubricCriterion[];
  readonly mode: GradingMode;
  readonly onChange: (rubric: RubricCriterion[]) => void;
}

/** Mức cao nhất đứng trước: thầy cô viết mô tả "hoàn thành tốt" trước. */
const LEVELS_HIGH_FIRST = [...LEVELS].reverse();

/**
 * Bảng rubric: mỗi tiêu chí có tên, mô tả và điểm tối đa; luôn còn ít nhất 1 tiêu chí.
 * Chấm theo mức: thay ô điểm bằng 3 ô mô tả mức.
 */
export function RubricEditor({ rubric, mode, onChange }: RubricEditorProps) {
  const { t } = useTranslation();
  const isLevels = mode === 'levels';
  const replace = (index: number, patch: Partial<RubricCriterion>) =>
    onChange(rubric.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const replaceLevel = (index: number, level: number, text: string) => {
    const current = rubric[index]?.levels ?? ['', '', ''];
    replace(index, { levels: current.map((old, j) => (j === level - 1 ? text : old)) });
  };
  const blank: RubricCriterion = isLevels
    ? { criterion: '', description: '', maxPoints: LEVEL_COUNT, levels: ['', '', ''] }
    : { criterion: '', description: '', maxPoints: 1 };

  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">{t('classroom.create.rubricTitle')}</legend>
      <ol className="space-y-3">
        {rubric.map((c, i) => {
          const n = i + 1;
          return (
            <li key={i} className={`grid gap-2 rounded border border-rule p-3 ${isLevels ? 'sm:grid-cols-[1fr_auto]' : 'sm:grid-cols-[1fr_6rem_auto]'}`}>
              <input
                aria-label={t('classroom.create.criterionLabel', { n })}
                value={c.criterion}
                maxLength={ASSIGNMENT_LIMITS.criterion}
                onChange={(e) => replace(i, { criterion: e.target.value })}
                className="rounded border border-rule bg-paper px-3 py-2 font-medium"
              />
              {!isLevels && (
                <input
                  type="number"
                  aria-label={t('classroom.create.pointsLabel', { n })}
                  min={1}
                  max={ASSIGNMENT_LIMITS.maxPoints}
                  value={c.maxPoints}
                  onChange={(e) => replace(i, { maxPoints: Math.min(ASSIGNMENT_LIMITS.maxPoints, Math.max(1, Math.round(Number(e.target.value)) || 1)) })}
                  className="rounded border border-rule bg-paper px-3 py-2 font-mono"
                />
              )}
              <button
                type="button"
                aria-label={t('classroom.create.removeCriterion', { n })}
                disabled={rubric.length <= 1}
                onClick={() => onChange(rubric.filter((_, j) => j !== i))}
                className="btn btn-ghost px-2 py-1 text-sm"
              >
                <X />
              </button>
              <textarea
                aria-label={t('classroom.create.descriptionLabel', { n })}
                value={c.description}
                maxLength={ASSIGNMENT_LIMITS.criterionDescription}
                rows={2}
                onChange={(e) => replace(i, { description: e.target.value })}
                className={`rounded border border-rule bg-paper p-2 text-sm ${isLevels ? 'sm:col-span-2' : 'sm:col-span-3'}`}
              />
              {isLevels && (
                <div className="grid gap-2 sm:col-span-2 md:grid-cols-3">
                  {LEVELS_HIGH_FIRST.map((level) => (
                    <label key={level} className="text-xs">
                      <span className="mb-1 block font-medium">{t(`grading.levels.${level}`)}</span>
                      <textarea
                        aria-label={t('classroom.create.levelLabel', { n, level: t(`grading.levels.${level}`) })}
                        value={c.levels?.[level - 1] ?? ''}
                        maxLength={ASSIGNMENT_LIMITS.levelDescription}
                        rows={2}
                        placeholder={t('classroom.create.levelPlaceholder')}
                        onChange={(e) => replaceLevel(i, level, e.target.value)}
                        className="w-full rounded border border-rule bg-paper p-2 text-sm"
                      />
                    </label>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        {rubric.length < ASSIGNMENT_LIMITS.rubric && (
          <button type="button" onClick={() => onChange([...rubric, blank])} className="btn btn-ghost text-sm">
            <Plus /> {t('classroom.create.addCriterion')}
          </button>
        )}
        {!isLevels && <span className="font-mono text-sm" data-testid="rubric-total">{t('classroom.create.rubricTotal', { total: rubricTotal(rubric) })}</span>}
      </div>
    </fieldset>
  );
}
