import { useState } from 'react';
import { useI18n } from '../i18n';
import { loadName, saveName } from '../session';
import { Modal } from './Modal';

interface Props {
  pending: boolean;
  onJoin: (code: string, name: string) => void;
  onClose: () => void;
}

export function JoinModal({ pending, onJoin, onClose }: Props) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [name, setName] = useState(loadName);

  const trimmed = name.trim();
  const valid = /^\d{6}$/.test(code) && trimmed.length > 0;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || pending) return;
    saveName(trimmed);
    onJoin(code, trimmed);
  };

  return (
    <Modal title={t('joinTitle')} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">
          <span className="label">{t('roomCode')}</span>
          <input
            className="input code-input"
            inputMode="numeric"
            value={code}
            placeholder={t('codePlaceholder')}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            autoFocus
          />
        </label>
        <label className="field">
          <span className="label">{t('yourName')}</span>
          <input
            className="input"
            value={name}
            maxLength={20}
            placeholder={t('namePlaceholder')}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn primary" disabled={!valid || pending}>
            {t('join')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
