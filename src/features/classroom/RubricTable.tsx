import { useTranslation } from 'react-i18next';
import { rubricTotal, type GradingMode, type RubricCriterion } from '@/storage/schemas/assignment';
import { LEVELS } from '@/storage/schemas/grade';

interface RubricTableProps {
  readonly rubric: readonly RubricCriterion[];
  readonly mode?: GradingMode;
}

const LEVELS_HIGH_FIRST = [...LEVELS].reverse();

/** Rubric chỉ đọc: học sinh biết trước bài được chấm theo những tiêu chí nào. */
export function RubricTable({ rubric, mode = 'points' }: RubricTableProps) {
  const { t } = useTranslation();
  if (mode === 'levels') return <RubricLevels rubric={rubric} />;
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-rule text-left">
          <th scope="col" className="py-2 pr-3">{t('classroom.assignment.criterion')}</th>
          <th scope="col" className="whitespace-nowrap py-2 pl-3 text-right">{t('classroom.assignment.points')}</th>
        </tr>
      </thead>
      <tbody>
        {rubric.map((c, i) => (
          <tr key={i} className="border-b border-rule align-top">
            <td className="py-2 pr-3">
              <span className="font-medium">{c.criterion}</span>
              {c.description && <span className="block text-xs text-muted">{c.description}</span>}
            </td>
            <td className="py-2 text-right font-mono">{c.maxPoints}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="py-2 pr-3 text-left">{t('classroom.assignment.total')}</th>
          <td className="py-2 text-right font-mono font-semibold">{rubricTotal(rubric)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Chấm theo mức: mỗi tiêu chí kèm mô tả từng mức (bỏ mức thầy cô không mô tả). */
function RubricLevels({ rubric }: { readonly rubric: readonly RubricCriterion[] }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted">{t('classroom.assignment.levelsNote')}</p>
      <ol className="space-y-3">
        {rubric.map((c, i) => (
          <li key={i} className="border-b border-rule pb-3 last:border-b-0">
            <p className="font-medium">{c.criterion}</p>
            {c.description && <p className="text-xs text-muted">{c.description}</p>}
            <dl className="mt-1 space-y-1">
              {LEVELS_HIGH_FIRST.filter((level) => (c.levels?.[level - 1] ?? '') !== '').map((level) => (
                <div key={level} className="grid grid-cols-[7.5rem_1fr] gap-2">
                  <dt className="text-xs font-semibold">{t(`grading.levels.${level}`)}</dt>
                  <dd className="text-xs">{c.levels?.[level - 1]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </div>
  );
}
