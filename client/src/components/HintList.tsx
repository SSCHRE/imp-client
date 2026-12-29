import { useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useAdded } from '../motion';
import type { GameView, Seat } from '../types';
import { Avatar } from './Avatar';

interface Props {
  game: GameView;
  playerId: string;
  present: Set<string>;
}

export function HintList({ game, playerId, present }: Props) {
  const { t } = useI18n();
  const listRef = useRef<HTMLUListElement>(null);
  const [glow, setGlow] = useState<{ top: number; height: number } | null>(null);
  const isNew = useAdded(game.hints.map((h) => h.playerId));
  const nextUpIndex = game.hints.length + 1;

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const row = list.querySelector<HTMLElement>('li.current');
      setGlow(row ? { top: row.offsetTop, height: row.offsetHeight } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [game.turnId, game.hints.length]);

  const row = (seat: Seat, index: number) => {
    const entry = game.hints.find((h) => h.playerId === seat.id);
    const current = game.turnId === seat.id && !entry;
    const gone = !present.has(seat.id);
    let status;
    if (entry?.text) {
      status = (
        <svg className={isNew(seat.id) ? 'check draw' : 'check'} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 13l4 4L19 7" />
        </svg>
      );
    } else if (entry) status = <span className="badge muted">{t('skippedLabel')}</span>;
    else if (current) {
      status = (
        <span className="dots" role="img" aria-label={t('nowLabel')}>
          <i />
          <i />
          <i />
        </span>
      );
    } else status = <span className="badge">{index === nextUpIndex ? t('nextLabel') : '...'}</span>;
    return (
      <li key={seat.id} className={current ? 'current' : gone ? 'gone' : ''}>
        <Avatar name={seat.name} color={seat.color} />
        <div className="hint-body">
          <div className="hint-head">
            <span className="player-name">{seat.name}</span>
            {seat.id === playerId && <span className="badge">{t('you')}</span>}
            <span className="spacer" />
            {status}
          </div>
          {entry?.text && <p className="hint-text">{entry.text}</p>}
        </div>
      </li>
    );
  };

  return (
    <div className="hint-wrap">
      <span
        className={glow ? 'turn-glow on' : 'turn-glow'}
        style={glow ? { transform: `translateY(${glow.top}px)`, height: glow.height } : undefined}
        aria-hidden="true"
      />
      <ul className="players hint-list" ref={listRef} aria-label={t('hintsThisRound')}>
        {game.seats.map(row)}
      </ul>
    </div>
  );
}
