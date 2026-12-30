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
}

export function Home({ pending, onCreate, onJoin }: Props) {
  const { t } = useI18n();
  const [modal, setModal] = useState<'create' | 'join' | null>(null);

  return (
    <div className="page">
      <Banner />
      <main className="container">
        <section className="card enter">
          <button type="button" className="btn primary large shine" onClick={() => setModal('create')}>
            {t('createRoom')}
          </button>
          <button type="button" className="btn secondary large" onClick={() => setModal('join')}>
            {t('joinWithCode')}
          </button>
        </section>
      </main>
      {modal === 'create' && (
        <CreateRoomModal pending={pending} onCreate={onCreate} onClose={() => setModal(null)} />
      )}
      {modal === 'join' && <JoinModal pending={pending} onJoin={onJoin} onClose={() => setModal(null)} />}
    </div>
  );
}
