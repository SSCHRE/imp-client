import { categories } from '../categories';
import { useI18n, type Key } from '../i18n';
import type { RoomSettings } from '../types';

interface Props {
  settings: RoomSettings;
  onChange: (settings: RoomSettings) => void;
  showPrivacy?: boolean;
}

export function SettingsForm({ settings, onChange, showPrivacy = true }: Props) {
  const { t } = useI18n();
  const set = (patch: Partial<RoomSettings>) => onChange({ ...settings, ...patch });

  const toggleCategory = (id: string) => {
    const has = settings.categories.includes(id);
    set({ categories: has ? settings.categories.filter((c) => c !== id) : [...settings.categories, id] });
  };

  const allSelected = settings.categories.length === categories.length;

  return (
    <div className="settings">
      {showPrivacy && (
        <div className="field">
          <span className="label">{t('privacy')}</span>
          <div className="segmented">
            {(['private', 'public'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={settings.privacy === value ? 'active' : ''}
                aria-pressed={settings.privacy === value}
                onClick={() => set({ privacy: value })}
              >
                {t(value)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="field">
        <span className="label">{t('imposterCount')}</span>
        <div className="segmented">
          {[0, 1, 2, 3].map((value) => (
            <button
              key={value}
              type="button"
              className={settings.imposters === value ? 'active' : ''}
              aria-pressed={settings.imposters === value}
              onClick={() => set({ imposters: value })}
            >
              {value === 0 ? t('auto') : value}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="label">{t('wordLanguage')}</span>
        <div className="segmented">
          {(['en', 'nl'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={settings.lang === value ? 'active' : ''}
              aria-pressed={settings.lang === value}
              onClick={() => set({ lang: value })}
            >
              {value === 'en' ? t('english') : t('dutch')}
            </button>
          ))}
        </div>
      </div>

      <div className="field row">
        <span className="label" id="hints-label">{t('hints')}</span>
        <button
          type="button"
          role="switch"
          aria-labelledby="hints-label"
          aria-checked={settings.hints}
          className={settings.hints ? 'switch on' : 'switch'}
          onClick={() => set({ hints: !settings.hints })}
        >
          <span />
        </button>
      </div>

      <div className="field">
        <div className="row">
          <span className="label">{t('categories')}</span>
          <button
            type="button"
            className="link-btn"
            onClick={() => set({ categories: allSelected ? [] : categories.map((c) => c.id) })}
          >
            {allSelected ? t('clear') : t('selectAll')}
          </button>
        </div>
        <div className="chips">
          {categories.map((category) => {
            const active = settings.categories.includes(category.id);
            return (
              <button
                key={category.id}
                type="button"
                className={active ? 'chip selectable active' : 'chip selectable'}
                onClick={() => toggleCategory(category.id)}
                aria-pressed={active}
              >
                <span>{category.emoji}</span> {t(`cat.${category.id}` as Key)}
              </button>
            );
          })}
        </div>
        {settings.categories.length === 0 && <p className="hint-error">{t('needCategory')}</p>}
      </div>
    </div>
  );
}
