import { useI18n } from '../i18n';
import { setMuted, useMuted } from '../sound';

export function SoundButton() {
  const { t } = useI18n();
  const muted = useMuted();
  return (
    <button
      type="button"
      className="round-btn"
      aria-label={muted ? t('soundOn') : t('soundOff')}
      aria-pressed={!muted}
      title={muted ? t('soundOn') : t('soundOff')}
      onClick={() => setMuted(!muted)}
    >
      <svg key={muted ? 'off' : 'on'} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
        {muted ? (
          <path d="m16 9 5 6m0-6-5 6" />
        ) : (
          <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </>
        )}
      </svg>
    </button>
  );
}
