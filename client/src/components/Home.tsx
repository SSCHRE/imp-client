import { useState } from 'react';
import { useI18n } from '../i18n';
import type { RoomSettings } from '../types';
import { Banner } from './Banner';
import { CreateRoomModal } from './CreateRoomModal';
import { JoinModal } from './JoinModal';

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
          <div className="mode-toggle" role="group" aria-label={t('gameMode')}>
            <button
              type="button"
              className={mode === 'pass' ? 'active' : ''}
              aria-pressed={mode === 'pass'}
              onClick={() => setMode('pass')}
            >
              {t('passPhone')}
            </button>
            <button
              type="button"
              className={mode === 'online' ? 'active' : ''}
              aria-pressed={mode === 'online'}
              onClick={() => setMode('online')}
            >
              {t('playOnline')}
            </button>
          </div>
          {mode === 'online' ? (
            <>
              <button type="button" className="btn primary large" onClick={() => setModal('create')}>
                {t('createRoom')}
              </button>
              <button type="button" className="btn secondary large" onClick={() => setModal('join')}>
                {t('joinWithCode')}
              </button>
            </>
          ) : (
            <>
              <p className="muted center">{t('passIntro')}</p>
              <button type="button" className="btn primary large" onClick={onLocal}>
                {t('startLocal')}
              </button>
            </>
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
