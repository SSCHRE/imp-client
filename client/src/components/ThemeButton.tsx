import { useI18n } from '../i18n';
import { setTheme, useTheme } from '../theme';

export function ThemeButton() {
  const { t } = useI18n();
  const dark = useTheme() === 'dark';
  const label = dark ? t('lightMode') : t('darkMode');
  return (
    <button type="button" className="round-btn" aria-label={label} title={label} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      <svg key={dark ? 'dark' : 'light'} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" />
        )}
      </svg>
    </button>
  );
}
