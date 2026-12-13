import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ModeSwitch } from '@/ui/ModeSwitch';
import { useModeSwitchStore } from '@/ui/mode-store';
import { PresentationController, PresentationToggle } from '@/ui/PresentationMode';
import { ThemeToggle } from '@/ui/ThemeToggle';
import { LanguageToggle } from '@/ui/LanguageToggle';
import { useOfflineStore } from '@/ui/offline';
import { Check } from '@/ui/icons';
import { PATHS } from './paths';
import { usePageMeta } from './seo/usePageMeta';
import { SOCIAL_HANDLE, SOCIAL_LINKS } from './seo/site';

/** Logo dẫn về trang chủ; Giới thiệu nằm ở chân trang. */
const NAV_ITEMS = [
  { to: PATHS.studio, key: 'nav.studio', end: false, featured: true },
  { to: PATHS.playground, key: 'nav.playground', end: false },
  { to: PATHS.lessons, key: 'nav.lessons', end: false },
  { to: PATHS.ethics, key: 'nav.ethics', end: false },
  { to: PATHS.teacher, key: 'nav.teacher', end: false },
] as const;

/**
 * Thanh đầu trang dính khi cuộn: đo chiều cao thật (thay đổi khi xuống dòng trên màn hình hẹp,
 * bằng 0 khi trình chiếu ẩn đi) vào biến CSS --header-h để các phần dính khác đặt ngay bên dưới.
 */
function useHeaderHeightVar() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = ref.current;
    const root = document.documentElement;
    if (!header) return undefined;
    const update = () => root.style.setProperty('--header-h', `${header.offsetHeight}px`);
    update();
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--header-h');
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--header-h');
    };
  }, []);
  return ref;
}

export function Layout() {
  const { t } = useTranslation();
  const headerRef = useHeaderHeightVar();
  usePageMeta();
  const offline = useOfflineStore((s) => s.status);
  /** Chỉ trang có nội dung đổi theo chế độ học (Studio ảnh, Đạo đức AI) mới hiện công tắc. */
  const showModeSwitch = useModeSwitchStore((s) => s.users > 0);

  return (
    <div className="flex min-h-screen flex-col">
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-rule bg-surface/90 backdrop-blur print:hidden presentation:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:gap-x-6 sm:py-3">
          <NavLink to="/" className="group flex items-baseline gap-2">
            <span className="font-display text-xl font-bold sm:text-2xl tracking-tight">
              LUP<span className="text-primary">·</span>Machine
            </span>
          </NavLink>

          <nav aria-label={t('nav.label')} className="order-3 w-full sm:order-none sm:w-auto">
            <ul className="flex gap-1 overflow-x-auto">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    data-featured={'featured' in item ? 'true' : undefined}
                    className={({ isActive }) =>
                      `block whitespace-nowrap rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-ink text-paper'
                          : 'featured' in item
                            ? 'bg-primary/10 font-semibold text-primary ring-1 ring-primary/40 hover:bg-primary/20'
                            : 'hover:bg-rule/60'
                      }`
                    }
                  >
                    {t(item.key)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            {showModeSwitch && <div className="mr-1"><ModeSwitch /></div>}
            <PresentationToggle />
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 print:p-0 presentation:max-w-none presentation:px-10 presentation:pt-16">
        <Outlet />
      </main>

      <footer className="border-t border-rule py-6 text-center font-mono text-xs text-muted print:hidden presentation:hidden">
        <p>{t('footer.privacy')}</p>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-sans text-sm">
          <span>{t('footer.follow', { handle: SOCIAL_HANDLE })}</span>
          {SOCIAL_LINKS.map((link) => (
            <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              {link.name}
            </a>
          ))}
        </p>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-sans text-sm">
          <Link to={PATHS.about} className="text-primary hover:underline">
            {t('nav.about')}
          </Link>
          <Link to={PATHS.glossary} className="text-primary hover:underline">
            {t('nav.glossary')}
          </Link>
          <Link to={PATHS.faq} className="text-primary hover:underline">
            {t('nav.faq')}
          </Link>
          <Link to={PATHS.runner} className="text-primary hover:underline">
            {t('nav.runner')}
          </Link>
        </p>
        {offline !== 'off' && (
          <p role="status" className={`mt-1 ${offline === 'error' ? 'text-warning' : offline === 'ready' ? 'text-accent' : ''}`} data-testid="offline-status">
            {offline === 'ready' && <Check className="mr-1" />}
            {t(`footer.offline.${offline}`)}
          </p>
        )}
      </footer>
      <PresentationController />
    </div>
  );
}
