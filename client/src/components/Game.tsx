import { useEffect, useState } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { play } from '../sound';
import type { ChatMessage, GameView, RoomView, Seat } from '../types';
import { useSecondsLeft } from '../useCountdown';
import { Avatar } from './Avatar';
import { Banner } from './Banner';
import { Chat } from './Chat';

interface Props {
  room: RoomView;
  game: GameView;
  playerId: string;
  chat: ChatMessage[];
  onHint: (text: string) => void;
  onVote: (target: string) => void;
  onEndVote: () => void;
  onGuess: (text: string) => void;
  onChat: (text: string) => void;
  onNext: () => void;
  onLobby: () => void;
  onLeave: () => void;
}

function Timer({ endsAt }: { endsAt: number | null }) {
  const { t } = useI18n();
  const seconds = useSecondsLeft(endsAt);
  if (seconds === null) return null;
  return <span className={seconds <= 5 ? 'timer urgent' : 'timer'} role="timer" aria-label={t('secondsLeft', { n: seconds })}>{t('secondsLeft', { n: seconds })}</span>;
}

function TextForm({ placeholder, button, onSubmit }: { placeholder: string; button: string; onSubmit: (text: string) => void }) {
  const [text, setText] = useState('');
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setText('');
  };
  return (
    <form className="share" onSubmit={submit}>
      <input
        className="input"
        value={text}
        maxLength={24}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setText(e.target.value)}
        autoFocus
      />
      <button type="submit" className="btn primary" disabled={!text.trim()}>
        {button}
      </button>
    </form>
  );
}

export function Game({ room, game, playerId, chat, onHint, onVote, onEndVote, onGuess, onChat, onNext, onLobby, onLeave }: Props) {
  const { t } = useI18n();
  const isHost = room.hostId === playerId;
  const { secret } = room;
  const reveal = game.reveal;
  const present = new Set(room.players.map((p) => p.id));
  const inRound = game.seats.some((s) => s.id === playerId) && present.has(playerId);
  const seatName = (id: string) => game.seats.find((s) => s.id === id)?.name ?? '';
  const seatCandidates = game.seats.filter((s) => present.has(s.id));
  const category = (id: string) => `${findCategory(id)?.emoji ?? ''} ${t(`cat.${id}` as Key)}`;
  const myTurn = game.stage === 'hints' && game.turnId === playerId;
  const nextUpIndex = game.hints.length + 1;
  const outcome = reveal?.outcome ?? null;
  const stage = game.stage;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [room.round]);

  useEffect(() => {
    if (myTurn) play('turn');
  }, [myTurn]);

  useEffect(() => {
    if (stage === 'vote' || stage === 'guess') play('flip');
  }, [stage]);

  useEffect(() => {
    if (!outcome) return;
    if (outcome === 'cancelled' || secret?.role === undefined) play('reveal');
    else play((outcome === 'crew') === (secret.role === 'crew') ? 'win' : 'lose');
  }, [outcome]);

  const roleCard = () => {
    if (!inRound || !secret) {
      return (
        <section className="card role spectator" key={`spectator-${room.round}`}>
          <p>{t('spectating')}</p>
        </section>
      );
    }
    if (secret.role === 'imposter') {
      return (
        <section className="card role imposter" key={`imposter-${room.round}`}>
          <span className="role-label">{t('youAreImposter')}</span>
          {secret.category ? (
            <>
              <strong className="role-word">{category(secret.category)}</strong>
              <p className="role-help">{t('categoryHint', { name: t(`cat.${secret.category}` as Key) })}</p>
            </>
          ) : (
            <p className="role-help">{t('noHint')}</p>
          )}
        </section>
      );
    }
    return (
      <section className="card role crew" key={`crew-${room.round}`}>
        <span className="role-label">{t('yourWord')}</span>
        <strong className="role-word">{secret.word}</strong>
        <p className="role-help">{t('crewHelp')}</p>
      </section>
    );
  };

  const hintRow = (seat: Seat, index: number) => {
    const entry = game.hints.find((h) => h.playerId === seat.id);
    const current = game.turnId === seat.id && !entry;
    const gone = !present.has(seat.id);
    let content;
    if (entry?.text) content = <span className="hint-text">{entry.text}</span>;
    else if (entry) content = <span className="badge muted">{t('skippedLabel')}</span>;
    else if (current) content = <span className="badge host">{t('nowLabel')}</span>;
    else content = <span className="badge">{index === nextUpIndex ? t('nextLabel') : '...'}</span>;
    return (
      <li key={seat.id} className={current ? 'current' : gone ? 'gone' : ''}>
        <Avatar name={seat.name} color={seat.color} />
        <span className="player-name">{seat.name}</span>
        {seat.id === playerId && <span className="badge">{t('you')}</span>}
        <span className="spacer" />
        {content}
      </li>
    );
  };

  const hintsCard = () => (
    <section className="card">
      <div className="row">
        <h3>{t('hintsThisRound')}</h3>
        {game.stage === 'hints' && <Timer endsAt={game.endsAt} />}
      </div>
      <ul className="players hint-list" aria-label={t('hintsThisRound')}>{game.seats.map(hintRow)}</ul>
      {game.stage === 'hints' &&
        (myTurn ? (
          <>
            <p className="turn-banner">{t('yourTurn')}</p>
            <TextForm placeholder={t('hintPlaceholder')} button={t('send')} onSubmit={onHint} />
          </>
        ) : (
          game.turnId && <p className="muted center">{t('turnOf', { name: seatName(game.turnId) })}</p>
        ))}
    </section>
  );

  const voteCard = () => (
    <section className="card">
      <div className="row">
        <h3>{t('voteTitle')}</h3>
        <Timer endsAt={game.endsAt} />
      </div>
      <p className="muted">{t('voteHelp')}</p>
      <ul className="players vote-list">
        {seatCandidates.map((seat) => (
          <li key={seat.id}>
            <Avatar name={seat.name} color={seat.color} />
            <span className="player-name">{seat.name}</span>
            {game.voted.includes(seat.id) && <span className="badge">{t('votedBtn')}</span>}
            <span className="spacer" />
            {inRound && seat.id !== playerId && (
              <button
                type="button"
                className={game.myVote === seat.id ? 'btn primary small' : 'btn secondary small'}
                aria-pressed={game.myVote === seat.id}
                aria-label={t('voteFor', { name: seat.name })}
                onClick={() => onVote(seat.id)}
              >
                {game.myVote === seat.id ? t('votedBtn') : t('voteBtn')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="muted center">{t('votedCount', { n: game.voted.length, total: seatCandidates.length })}</p>
      {isHost && (
        <button type="button" className="btn secondary" onClick={onEndVote}>
          {t('endVoting')}
        </button>
      )}
    </section>
  );

  const guessCard = () => (
    <section className="card">
      <div className="row">
        <h3>{t('guessTitle')}</h3>
        <Timer endsAt={game.endsAt} />
      </div>
      {secret?.role === 'imposter' && inRound ? (
        <>
          <p className="muted">{t('guessHelp')}</p>
          <TextForm placeholder={t('guessPlaceholder')} button={t('guessBtn')} onSubmit={onGuess} />
        </>
      ) : (
        <p className="muted">{t('guessWaiting')}</p>
      )}
    </section>
  );

  const scoreboard = () => (
    <section className="card">
      <h3>{t('scores')}</h3>
      <ul className="players">
        {[...room.players]
          .sort((a, b) => b.score - a.score)
          .map((player) => (
            <li key={player.id} className={player.connected ? '' : 'offline'}>
              <Avatar name={player.name} color={player.color} />
              <span className="player-name">{player.name}</span>
              {player.id === playerId && <span className="badge">{t('you')}</span>}
              <span className="spacer" />
              <span className="score">{t('points', { n: player.score })}</span>
            </li>
          ))}
      </ul>
    </section>
  );

  const revealCard = () => {
    if (!reveal) return null;
    const counts = new Map<string, number>();
    Object.values(reveal.votes).forEach((target) => counts.set(target, (counts.get(target) ?? 0) + 1));
    const cancelled = reveal.outcome === 'cancelled';
    return (
      <>
        <section className={`card result ${reveal.outcome}`} key={`result-${room.round}`}>
          <h2 className="center">
            {cancelled ? t('cancelled') : reveal.outcome === 'crew' ? t('crewWins') : t('impostersWin')}
          </h2>
          {cancelled && <p className="muted center">{t('cancelledHelp')}</p>}
          <div className="reveal-word">
            <span className="muted">{t('theWord')}</span>
            <strong>{reveal.word}</strong>
            <span className="muted">{category(reveal.category)}</span>
          </div>
          <h3>{t('theImposters')}</h3>
          <ul className="players">
            {reveal.imposters.map((id) => (
              <li key={id}>
                <Avatar name={seatName(id)} color={game.seats.find((s) => s.id === id)?.color ?? 0} />
                <span className="player-name">{seatName(id)}</span>
                <span className="spacer" />
                <span className="badge">{t('votesLabel', { n: counts.get(id) ?? 0 })}</span>
              </li>
            ))}
          </ul>
          {reveal.guesses.map((guess) => (
            <p key={guess.playerId} className={guess.correct ? 'guess correct' : 'guess'}>
              {t('guessedLabel', { name: seatName(guess.playerId), text: guess.text })}
            </p>
          ))}
          <div className="votes-summary">
            {game.seats
              .filter((s) => !reveal.imposters.includes(s.id) && counts.has(s.id))
              .map((seat) => (
                <span key={seat.id} className="chip">
                  {seat.name}: {t('votesLabel', { n: counts.get(seat.id) ?? 0 })}
                </span>
              ))}
          </div>
        </section>
        {scoreboard()}
        <div className="footer-actions">
          {isHost ? (
            <>
              <button type="button" className="btn primary large" onClick={onNext}>
                {t('nextRound')}
                <small>{t('samePlayers')}</small>
              </button>
              <button type="button" className="btn secondary large" onClick={onLobby}>
                {t('backToLobby')}
              </button>
            </>
          ) : (
            <p className="muted center">{t('waitingHostNext')}</p>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="page">
      <Banner compact />
      <main className="container">
        <div className="row game-head">
          <span className="pill">{t('round', { n: room.round })}</span>
          <span className="muted">{room.code}</span>
        </div>
        {roleCard()}
        {reveal ? (
          revealCard()
        ) : (
          <>
            {game.stage === 'vote' && voteCard()}
            {game.stage === 'guess' && guessCard()}
            {hintsCard()}
          </>
        )}
        <Chat messages={chat} playerId={playerId} onSend={onChat} />
        <div className="footer-actions">
          <button type="button" className="btn secondary large" onClick={onLeave}>
            {t('leaveRoom')}
          </button>
        </div>
      </main>
    </div>
  );
}
