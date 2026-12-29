import { useState } from 'react';
import { useI18n } from '../i18n';
import { loadName, saveName } from '../session';
import type { RoomSettings } from '../types';
import { Modal } from './Modal';
import { SettingsForm } from './SettingsForm';

interface Props {
  pending: boolean;
  onCreate: (name: string, settings: RoomSettings) => void;
  onClose: () => void;
}

export function CreateRoomModal({ pending, onCreate, onClose }: Props) {
  const { t, lang } = useI18n();
  const [name, setName] = useState(loadName);
  const [settings, setSettings] = useState<RoomSettings>({
    privacy: 'private',
    imposters: 0,
    hints: false,
    lang,
    categories: ['easy'],
  });

  const trimmed = name.trim();
  const valid = trimmed.length > 0 && settings.categories.length > 0;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || pending) return;
    saveName(trimmed);
    onCreate(trimmed, settings);
  };

  return (
    <Modal title={t('createTitle')} onClose={onClose}>
      <form onSubmit={submit}>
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
        <SettingsForm settings={settings} onChange={setSettings} />
        <div className="actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn primary" disabled={!valid || pending}>
            {t('create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
