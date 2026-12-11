import { useTranslation } from 'react-i18next';
import { Compass, Microscope, type IconComponent } from './icons';
import { useModeStore, type LearningMode } from './mode-store';

const MODES: readonly LearningMode[] = ['explore', 'expert'];
const MODE_ICONS: Record<LearningMode, IconComponent> = { explore: Compass, expert: Microscope };

/** Công tắc chế độ học: Khám phá / Chuyên sâu, hiển thị bằng icon (tên chế độ đọc cho trình đọc màn hình và hiện khi rê chuột). */
export function ModeSwitch() {
  const { t } = useTranslation();
  const mode = useModeStore((s) => s.mode);
  const setMode = useModeStore((s) => s.setMode);

  return (
    <fieldset className="flex rounded border border-rule bg-surface p-0.5 text-sm">
      <legend className="sr-only">{t('mode.label')}</legend>
      {MODES.map((m) => {
        const Icon = MODE_ICONS[m];
        return (
        <label
          key={m}
          title={`${t(`mode.${m}`)}: ${t(`mode.${m}Hint`)}`}
          className={`flex cursor-pointer items-center rounded px-1.5 py-1 sm:px-2 font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
            mode === m ? 'bg-accent text-accent-ink' : 'text-muted'
          }`}
        >
          <input
            type="radio"
            name="learning-mode"
            value={m}
            checked={mode === m}
            onChange={() => setMode(m)}
            className="sr-only"
          />
          <Icon />
          <span className="sr-only">{t(`mode.${m}`)}</span>
        </label>
        );
      })}
    </fieldset>
  );
}
