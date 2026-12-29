import { categories } from '../categories';
import { useI18n, type Key } from '../i18n';
import type { RoomSettings } from '../types';
import { Segmented } from './Segmented';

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
          <Segmented
            label={t('privacy')}
            options={(['private', 'public'] as const).map((value) => ({ value, label: t(value) }))}
            value={settings.privacy}
            onChange={(privacy) => set({ privacy })}
          />
        </div>
      )}

      <div className="field">
        <span className="label">{t('imposterCount')}</span>
        <Segmented
          label={t('imposterCount')}
          options={[0, 1, 2, 3].map((value) => ({ value, label: value === 0 ? t('auto') : value }))}
          value={settings.imposters}
          onChange={(imposters) => set({ imposters })}
        />
      </div>

      <div className="field">
        <span className="label">{t('wordLanguage')}</span>
        <Segmented
          label={t('wordLanguage')}
          options={[
            { value: 'en', label: t('english') },
            { value: 'nl', label: t('dutch') },
          ] as const}
          value={settings.lang}
          onChange={(lang) => set({ lang })}
        />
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
                <span className="emoji">{category.emoji}</span> {t(`cat.${category.id}` as Key)}
              </button>
            );
          })}
        </div>
        {settings.categories.length === 0 && <p className="hint-error">{t('needCategory')}</p>}
      </div>
    </div>
  );
}
