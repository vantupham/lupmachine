import { useTranslation } from 'react-i18next';
import { rememberLanguage, type Language } from '@/i18n';
import { Languages } from './icons';

/** Mã ngắn của ngôn ngữ sẽ chuyển sang, hiện cạnh icon cho dễ nhận ra. */
const SHORT_CODE: Record<Language, string> = { vi: 'VI', en: 'EN' };

/** Nút đổi tiếng Việt / tiếng Anh trên thanh đầu trang; lựa chọn được nhớ cho lần sau. */
export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const next: Language = i18n.language === 'vi' ? 'en' : 'vi';

  const toggle = () => {
    void i18n.changeLanguage(next);
    rememberLanguage(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      lang={next}
      aria-label={t('nav.switchTo')}
      title={t('nav.switchTo')}
      className="btn btn-ghost gap-1 px-2 py-1.5 text-sm sm:px-2.5"
    >
      <Languages />
      <span aria-hidden="true" className="font-mono text-xs font-semibold">
        {SHORT_CODE[next]}
      </span>
    </button>
  );
}
