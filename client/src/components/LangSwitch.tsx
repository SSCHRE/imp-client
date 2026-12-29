import { useI18n, type Lang } from '../i18n';

const options: Lang[] = ['en', 'nl'];

export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="lang" role="group" aria-label={t('language')}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={option === lang ? 'active' : ''}
          onClick={() => setLang(option)}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
