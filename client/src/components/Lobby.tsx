import { useState } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import type { ChatMessage, RoomSettings, RoomView } from '../types';
import { Avatar } from './Avatar';
import { Banner } from './Banner';
import { Chat } from './Chat';
import { SettingsForm } from './SettingsForm';

interface Props {
  room: RoomView;
  playerId: string;
  chat: ChatMessage[];
  onChat: (text: string) => void;
  onSettings: (settings: RoomSettings) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function Lobby({ room, playerId, chat, onChat, onSettings, onStart, onLeave }: Props) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const isHost = room.hostId === playerId;
  const host = room.players.find((p) => p.id === room.hostId);
  const link = `${location.origin}/online/${room.code}`;
  const { settings } = room;
  const canStart = room.players.filter((p) => p.connected).length >= 3 && settings.categories.length > 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const input = document.createElement('textarea');
      input.value = link;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="page">
      <Banner compact />
      <main className="container">
        <section className="card">
          <h2 className="center">{t('waiting')}</h2>
          <div className="code-boxes" aria-label={t('roomCode')}>
            {room.code.split('').map((digit, index) => (
              <span key={index} className="code-box">
                {digit}
              </span>
            ))}
          </div>
          <div className="share">
            <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('shareLink')} />
            <button type="button" className="btn primary" onClick={copy}>
              {copied ? t('copied') : t('copy')}
            </button>
          </div>
          <div className="chips">
            {settings.categories.map((id) => (
              <span key={id} className="chip">
                <span>{findCategory(id)?.emoji}</span> {t(`cat.${id}` as Key)}
              </span>
            ))}
          </div>
          <p className="status-line">
            {t('hostedBy', { name: host?.name ?? '' })} · {settings.imposters === 0 ? t('impostersAuto') : t('imposters', { n: settings.imposters })} ·{' '}
            {settings.hints ? t('hintsOn') : t('hintsOff')}
          </p>
        </section>

        {isHost && (
          <section className="card">
            <h3>{t('editSettings')}</h3>
            <SettingsForm settings={settings} onChange={onSettings} />
          </section>
        )}

        <section className="card">
          <div className="row">
            <h3>{t('players')}</h3>
            <span className="pill">{room.players.length}</span>
          </div>
          <ul className="players">
            {room.players.map((player) => (
              <li key={player.id} className={player.connected ? '' : 'offline'}>
                <Avatar name={player.name} color={player.color} />
                <span className="player-name">{player.name}</span>
                {player.id === room.hostId && <span className="badge host">{t('host')}</span>}
                {player.id === playerId && <span className="badge">{t('you')}</span>}
                {!player.connected && <span className="badge muted">{t('offline')}</span>}
                {room.round > 0 && (
                  <>
                    <span className="spacer" />
                    <span className="score">{t('points', { n: player.score })}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>

        <Chat messages={chat} playerId={playerId} onSend={onChat} />

        <div className="footer-actions">
          {isHost ? (
            <>
              <button type="button" className="btn primary large" onClick={onStart} disabled={!canStart}>
                {t('startGame')}
              </button>
              {!canStart && <p className="muted center">{t('needPlayers')}</p>}
            </>
          ) : (
            <p className="muted center">{t('waitingForHost')}</p>
          )}
          <button type="button" className="btn secondary large" onClick={onLeave}>
            {t('leaveRoom')}
          </button>
        </div>
      </main>
    </div>
  );
}
