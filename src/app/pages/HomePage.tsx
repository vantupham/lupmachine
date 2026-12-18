import { useTranslation } from 'react-i18next';
import { ProjectTypeCards } from '@/features/studio/quick-start/ProjectTypeCards';
import { RecentProjects } from '@/features/studio/quick-start/RecentProjects';
import { PixelSpecimen } from './specimen/PixelSpecimen';

export function HomePage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-16">
      <section aria-labelledby="hero-title" className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 id="hero-title" className="font-display text-4xl leading-[1.1] font-bold tracking-tight sm:text-5xl">
            {t('home.title')}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{t('home.lead')}</p>
        </div>
        <PixelSpecimen caption={t('home.specimenCaption')} />
      </section>

      <div className="space-y-10">
        <RecentProjects />
        <section id="quick-start" aria-labelledby="quick-start-title" className="scroll-mt-6 space-y-4">
          <div>
            <h2 id="quick-start-title" className="font-display text-3xl font-bold">
              {t('quickStart.title')}
            </h2>
            <p className="mt-1 max-w-2xl text-muted">{t('quickStart.lead')}</p>
          </div>
          <ProjectTypeCards />
        </section>
      </div>
    </div>
  );
}
