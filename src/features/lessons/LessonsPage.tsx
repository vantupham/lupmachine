import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LESSON_TRACKS, LESSONS } from '@/content/lessons';
import { ArrowRight } from '@/ui/icons';
import { lessonPath } from '@/app/paths';

/** Bài kèm số thứ tự toàn cục (01, 02…): số không đổi khi chia nhóm, giữ khớp với phiếu in và video đã phát. */
const NUMBERED = LESSONS.map((lesson, i) => ({ lesson, number: String(i + 1).padStart(2, '0') }));

export function LessonsPage() {
  const { t, i18n } = useTranslation();
  const groups = LESSON_TRACKS.map((track) => ({ track, items: NUMBERED.filter(({ lesson }) => lesson.track === track) })).filter((g) => g.items.length > 0);
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl font-bold">{t('lessons.title')}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t('lessons.lead')}</p>
        {i18n.language !== 'vi' && <p className="mt-2 text-sm text-warning">{t('lessons.onlyVietnamese')}</p>}
      </header>
      {groups.map(({ track, items }) => (
        <section key={track} aria-labelledby={`track-${track}`} className="space-y-3">
          <h2 id={`track-${track}`} className="text-2xl font-semibold">{t(`lessons.tracks.${track}`)}</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {items.map(({ lesson, number }) => (
              <li key={lesson.id} className="lab-card lab-card-interactive flex flex-col gap-2 p-5">
                <span className="font-mono text-xs text-primary">{number}</span>
                <h3 className="font-display text-xl font-bold" lang="vi">{lesson.title}</h3>
                <p className="text-sm text-muted" lang="vi">{lesson.summary}</p>
                <p className="font-mono text-xs">
                  {t('lessons.minutes', { minutes: lesson.minutes })}
                </p>
                <Link to={lessonPath(lesson.id)} className="btn btn-primary mt-auto self-start text-sm" aria-label={`${t('lessons.open')}: ${lesson.title}`}>
                  {t('lessons.open')} <ArrowRight />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
