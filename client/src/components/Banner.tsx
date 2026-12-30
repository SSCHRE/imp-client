import { useI18n } from '../i18n';
import { LangSwitch } from './LangSwitch';
import { SoundButton } from './SoundButton';
import { ThemeButton } from './ThemeButton';

export function Banner({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <header className={compact ? 'banner compact' : 'banner'}>
      <div className="banner-inner">
        <div className="banner-top">
          <img src="/icon.svg" alt="" className="banner-icon" />
          <div className="banner-tools">
            <ThemeButton />
            <SoundButton />
            <LangSwitch />
          </div>
        </div>
        <h1>{t('title')}</h1>
        {!compact && <p>{t('tagline')}</p>}
      </div>
    </header>
  );
}
