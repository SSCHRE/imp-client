import { useState } from 'react';
import { useI18n } from '../i18n';
import {
  DISCUSSION_MINUTES,
  MAX_LOCAL_PLAYERS,
  MIN_LOCAL_PLAYERS,
  cleanNames,
  hasDuplicates,
  type LocalSetup as Setup,
} from '../local';
import { play } from '../sound';
import { Avatar } from './Avatar';
import { Banner } from './Banner';
import { SettingsForm } from './SettingsForm';

interface Props {
  initial: Setup;
  onStart: (setup: Setup) => void;
  onBack: () => void;
}

export function LocalSetup({ initial, onStart, onBack }: Props) {
  const { t } = useI18n();
  const [names, setNames] = useState(initial.names);
  const [settings, setSettings] = useState(initial.settings);
  const [minutes, setMinutes] = useState(initial.minutes);

  const filled = cleanNames(names);
  const duplicates = hasDuplicates(filled);
  const valid = filled.length >= MIN_LOCAL_PLAYERS && !duplicates && settings.categories.length > 0;

  const rename = (index: number, value: string) => setNames(names.map((n, i) => (i === index ? value : n)));
  const remove = (index: number) => setNames(names.filter((_, i) => i !== index));
  const add = () => setNames([...names, '']);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    play('tap');
    onStart({ names: filled, settings, minutes });
  };

  return (
    <div className="page">
      <Banner compact />
      <main className="container">
        <form className="container-form" onSubmit={submit}>
          <section className="card">
            <div className="row">
              <h2>{t('passPhone')}</h2>
              <span className="pill">{filled.length}</span>
            </div>
            <p className="muted">{t('localHelp')}</p>
            <ul className="players name-list">
              {names.map((name, index) => (
                <li key={index}>
                  <Avatar name={name.trim() || '?'} color={index} />
                  <input
                    className="input"
                    value={name}
                    maxLength={20}
                    placeholder={t('playerN', { n: index + 1 })}
                    aria-label={t('playerN', { n: index + 1 })}
                    onChange={(e) => rename(index, e.target.value)}
                  />
                  {names.length > MIN_LOCAL_PLAYERS && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={t('removePlayer', { name: name.trim() || t('playerN', { n: index + 1 }) })}
                      onClick={() => remove(index)}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {names.length < MAX_LOCAL_PLAYERS && (
              <button type="button" className="btn secondary" onClick={add}>
                {t('addPlayer')}
              </button>
            )}
            {duplicates && <p className="hint-error">{t('dupNames')}</p>}
            {!duplicates && filled.length < MIN_LOCAL_PLAYERS && <p className="muted center">{t('needLocalPlayers')}</p>}
          </section>

          <section className="card">
            <h3>{t('gameSettings')}</h3>
            <SettingsForm settings={settings} onChange={setSettings} showPrivacy={false} />
            <div className="field">
              <span className="label">{t('discussTime')}</span>
              <div className="segmented">
                {DISCUSSION_MINUTES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={minutes === value ? 'active' : ''}
                    aria-pressed={minutes === value}
                    onClick={() => setMinutes(value)}
                  >
                    {t('minutes', { n: value })}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className="footer-actions">
            <button type="submit" className="btn primary large" disabled={!valid}>
              {t('startRound')}
            </button>
            <button type="button" className="btn secondary large" onClick={onBack}>
              {t('backHome')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
