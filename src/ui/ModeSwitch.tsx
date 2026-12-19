import { useTranslation } from 'react-i18next';
import { Compass, Microscope, Sprout, type IconComponent } from './icons';
import { useModeStore, type LearningLevel } from './mode-store';

const MODES: readonly LearningLevel[] = ['young', 'explore', 'expert'];
const MODE_ICONS: Record<LearningLevel, IconComponent> = { young: Sprout, explore: Compass, expert: Microscope };

/** Công tắc chế độ học: Lớp nhỏ / Khám phá / Chuyên sâu, hiển thị bằng icon (tên chế độ đọc cho trình đọc màn hình và hiện khi rê chuột). */
export function ModeSwitch() {
  const { t } = useTranslation();
  const mode = useModeStore((s) => (s.isYoung ? 'young' : s.mode));
  const setLevel = useModeStore((s) => s.setLevel);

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
            onChange={() => setLevel(m)}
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
