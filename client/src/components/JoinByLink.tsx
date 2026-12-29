import { useState } from 'react';
import { useI18n } from '../i18n';
import { loadName, saveName } from '../session';
import { Banner } from './Banner';

interface Props {
  code: string;
  pending: boolean;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
}

export function JoinByLink({ code, pending, onJoin, onBack }: Props) {
  const { t } = useI18n();
  const [name, setName] = useState(loadName);
  const trimmed = name.trim();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed || pending) return;
    saveName(trimmed);
    onJoin(code, trimmed);
  };

  return (
    <div className="page">
      <Banner compact />
      <main className="container">
        <form className="card" onSubmit={submit}>
          <h2>{t('joinRoomTitle', { code })}</h2>
          <label className="field">
            <span className="label">{t('yourName')}</span>
            <input
              className="input"
              value={name}
              maxLength={20}
              placeholder={t('namePlaceholder')}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </label>
          <div className="actions">
            <button type="button" className="btn secondary" onClick={onBack}>
              {t('back')}
            </button>
            <button type="submit" className="btn primary" disabled={!trimmed || pending}>
              {t('join')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
