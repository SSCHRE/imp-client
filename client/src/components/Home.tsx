import { useState } from 'react';
import { useI18n } from '../i18n';
import type { RoomSettings } from '../types';
import { Banner } from './Banner';
import { CreateRoomModal } from './CreateRoomModal';
import { JoinModal } from './JoinModal';
import { Segmented } from './Segmented';

interface Props {
  pending: boolean;
  onCreate: (name: string, settings: RoomSettings) => void;
  onJoin: (code: string, name: string) => void;
  onLocal: () => void;
}

export function Home({ pending, onCreate, onJoin, onLocal }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<'pass' | 'online'>('online');
  const [modal, setModal] = useState<'create' | 'join' | null>(null);

  return (
    <div className="page">
      <Banner />
      <main className="container">
        <section className="card">
          <Segmented
            className="mode-toggle"
            label={t('gameMode')}
            options={[
              { value: 'pass', label: t('passPhone') },
              { value: 'online', label: t('playOnline') },
            ] as const}
            value={mode}
            onChange={setMode}
          />
          {mode === 'online' ? (
            <div className="stack enter" key="online">
              <button type="button" className="btn primary large shine" onClick={() => setModal('create')}>
                {t('createRoom')}
              </button>
              <button type="button" className="btn secondary large" onClick={() => setModal('join')}>
                {t('joinWithCode')}
              </button>
            </div>
          ) : (
            <div className="stack enter" key="pass">
              <p className="muted center">{t('passIntro')}</p>
              <button type="button" className="btn primary large shine" onClick={onLocal}>
                {t('startLocal')}
              </button>
            </div>
          )}
        </section>
      </main>
      {modal === 'create' && (
        <CreateRoomModal pending={pending} onCreate={onCreate} onClose={() => setModal(null)} />
      )}
      {modal === 'join' && <JoinModal pending={pending} onJoin={onJoin} onClose={() => setModal(null)} />}
    </div>
  );
}
