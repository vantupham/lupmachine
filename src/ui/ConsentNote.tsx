import { useTranslation } from 'react-i18next';
import { Info } from '@/ui/icons';

export type ConsentKind = 'face' | 'voice' | 'body';

/** Lời nhắc xin phép trước khi thu hình, tiếng, dáng người của bạn bè (dữ liệu cá nhân). */
export function ConsentNote({ kind }: { readonly kind: ConsentKind }) {
  const { t } = useTranslation();
  return (
    <p className="flex items-start gap-2 rounded border-l-4 border-accent bg-surface px-3 py-2 text-sm" data-testid="consent-note">
      <Info aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      <span>{t(`consent.${kind}`)}</span>
    </p>
  );
}
