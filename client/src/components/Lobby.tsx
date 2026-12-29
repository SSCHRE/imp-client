import { useState } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { delay, useAdded } from '../motion';
import type { RoomSettings, RoomView } from '../types';
import { Avatar } from './Avatar';
import { SettingsForm } from './SettingsForm';

interface Props {
  room: RoomView;
  playerId: string;
  onSettings: (settings: RoomSettings) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function Lobby({ room, playerId, onSettings, onStart, onLeave }: Props) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const isHost = room.hostId === playerId;
  const joined = useAdded(room.players.map((p) => p.id));
  const host = room.players.find((p) => p.id === room.hostId);
  const link = `${location.origin}/online/${room.code}`;
  const { settings } = room;
  const settingsOpen = expanded || settings.categories.length === 0;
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
    <>
      <section className="card">
        <h2 className="center">{t('waiting')}</h2>
        <div className="code-boxes" aria-label={t('roomCode')}>
          {room.code.split('').map((digit, index) => (
            <span key={index} className="code-box" style={delay(index * 60)}>
              {digit}
            </span>
          ))}
        </div>
        <div className="share">
          <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('shareLink')} />
          <button type="button" className={copied ? 'btn primary copied' : 'btn primary'} onClick={copy}>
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
        <section className={settingsOpen ? 'card fold open' : 'card fold'}>
          <h3>
            <button type="button" className="fold-head" aria-expanded={settingsOpen} aria-controls="room-settings" onClick={() => setExpanded(!settingsOpen)}>
              {t('editSettings')}
              <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </h3>
          <div className="fold-body" id="room-settings">
            <div>
              <SettingsForm settings={settings} onChange={onSettings} />
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="row">
          <h3>{t('players')}</h3>
          <span className="pill">{room.players.length}</span>
        </div>
        <ul className="players">
          {room.players.map((player) => (
            <li key={player.id} className={`${player.connected ? '' : 'offline'}${joined(player.id) ? ' pop' : ''}`}>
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

      <div className="footer-actions">
        {isHost ? (
          <>
            <button type="button" className={canStart ? 'btn primary large shine' : 'btn primary large'} onClick={onStart} disabled={!canStart}>
              {t('startGame')}
            </button>
            {!canStart && <p className="muted center">{t('needPlayers')}</p>}
          </>
        ) : (
          <p className="muted center">{host && !host.connected ? t('hostAway', { name: host.name }) : t('waitingForHost')}</p>
        )}
        <button type="button" className="btn secondary large" onClick={onLeave}>
          {t('leaveRoom')}
        </button>
      </div>
    </>
  );
}
