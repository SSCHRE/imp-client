import { useEffect } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { delay, reducedMotion, useAdded } from '../motion';
import { rememberWord } from '../recentWords';
import { play } from '../sound';
import type { GameView, RoomView } from '../types';
import { Avatar } from './Avatar';
import { Confetti } from './Confetti';
import { CountUp } from './CountUp';
import { HintList } from './HintList';
import { RoleCard } from './RoleCard';
import { Timer, TimerBar } from './Timer';

interface Props {
  room: RoomView;
  game: GameView;
  playerId: string;
  intro: boolean;
  staged: boolean;
  onVote: (target: string) => void;
  onEndVote: () => void;
  onNext: () => void;
  onLobby: () => void;
  onLeave: () => void;
}

export function Game({ room, game, playerId, intro, staged, onVote, onEndVote, onNext, onLobby, onLeave }: Props) {
  const { t } = useI18n();
  const isHost = room.hostId === playerId;
  const host = room.players.find((p) => p.id === room.hostId);
  const { secret } = room;
  const reveal = game.reveal;
  const present = new Set(room.players.map((p) => p.id));
  const inRound = game.seats.some((s) => s.id === playerId) && present.has(playerId);
  const seatName = (id: string) => game.seats.find((s) => s.id === id)?.name ?? '';
  const seatColor = (id: string) => game.seats.find((s) => s.id === id)?.color ?? 0;
  const seatCandidates = game.seats.filter((s) => present.has(s.id));
  const category = (id: string) => `${findCategory(id)?.emoji ?? ''} ${t(`cat.${id}` as Key)}`;
  const myTurn = game.stage === 'hints' && game.turnId === playerId;
  const hasVoted = useAdded(game.voted);
  const outcome = reveal?.outcome ?? null;
  const knownWord = reveal?.word ?? secret?.word;
  const stage = game.stage;

  const imposterAt = (index: number) => 600 + index * 350;
  const wordAt = imposterAt(Math.max(0, (reveal?.imposters.length ?? 1) - 1)) + 450;
  const verdictAt = wordAt + 350;
  const restAt = verdictAt + 100;
  const won = Boolean(secret && outcome && outcome !== 'cancelled' && (outcome === 'crew') === (secret.role === 'crew'));

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [outcome]);

  useEffect(() => {
    if (myTurn) play('turn');
  }, [myTurn]);

  useEffect(() => {
    if (stage === 'vote' || stage === 'guess') play('flip');
  }, [stage]);

  useEffect(() => {
    if (knownWord) rememberWord(knownWord);
  }, [knownWord]);

  useEffect(() => {
    if (!outcome || !staged) return;
    const cue = outcome === 'cancelled' || !secret ? 'reveal' : won ? 'win' : 'lose';
    const timer = setTimeout(() => play(cue), reducedMotion() ? 0 : verdictAt);
    return () => clearTimeout(timer);
  }, [outcome]);

  const roleCard = () => {
    if (!inRound || !secret) {
      return (
        <section className="card role spectator">
          <p>{t('spectating')}</p>
        </section>
      );
    }
    return (
      <RoleCard
        imposter={secret.role === 'imposter'}
        word={secret.word}
        category={secret.category}
        flip={intro}
        wait={900}
      />
    );
  };

  const hintsCard = () => (
    <section className="card">
      <div className="row">
        <h3>{t('hintsThisRound')}</h3>
        {game.stage === 'hints' && <Timer endsAt={game.endsAt} />}
      </div>
      {game.stage === 'hints' && <TimerBar endsAt={game.endsAt} duration={game.duration} />}
      <HintList game={game} playerId={playerId} present={present} />
    </section>
  );

  const voteCard = () => (
    <section className="card enter">
      <div className="row">
        <h3>{t('voteTitle')}</h3>
        <Timer endsAt={game.endsAt} />
      </div>
      <TimerBar endsAt={game.endsAt} duration={game.duration} />
      <p className="muted">{t('voteHelp')}</p>
      <ul className="players vote-list">
        {seatCandidates.map((seat) => {
          const hint = game.hints.find((h) => h.playerId === seat.id);
          return (
            <li key={seat.id} className={game.myVote === seat.id ? 'selected' : ''}>
              <Avatar name={seat.name} color={seat.color} />
              <div className="vote-body">
                <div className="vote-head">
                  <span className="player-name">{seat.name}</span>
                  {seat.id === playerId && <span className="badge">{t('you')}</span>}
                  {game.voted.includes(seat.id) && (
                    <span className={hasVoted(seat.id) ? 'badge pop' : 'badge'}>{t('votedBtn')}</span>
                  )}
                </div>
                {hint?.text ? <p className="hint-text">{hint.text}</p> : <p className="muted">{t('noHintGiven')}</p>}
              </div>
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
          );
        })}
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
    <section className="card enter">
      <div className="row">
        <h3>{t('guessTitle')}</h3>
        <Timer endsAt={game.endsAt} />
      </div>
      <TimerBar endsAt={game.endsAt} duration={game.duration} />
      <p className="muted">{secret?.role === 'imposter' && inRound ? t('guessHelp') : t('guessWaiting')}</p>
    </section>
  );

  const scoreboard = () => {
    const gained = (id: string) => {
      if (!reveal || !game.seats.some((s) => s.id === id)) return 0;
      const isImposter = reveal.imposters.includes(id);
      if (reveal.outcome === 'crew' && !isImposter) return 1;
      return reveal.outcome === 'imposters' && isImposter ? 2 : 0;
    };
    return (
      <section className="card stage-in" style={delay(restAt)}>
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
                <CountUp
                  from={staged ? player.score - gained(player.id) : player.score}
                  to={player.score}
                  wait={restAt + 300}
                />
              </li>
            ))}
        </ul>
      </section>
    );
  };

  const revealCard = () => {
    if (!reveal) return null;
    const counts = new Map<string, number>();
    Object.values(reveal.votes).forEach((target) => counts.set(target, (counts.get(target) ?? 0) + 1));
    const cancelled = reveal.outcome === 'cancelled';
    return (
      <div className={staged ? 'reveal staged' : 'reveal'}>
        <section className="card result">
          <h3 className="center stage-in" style={delay(0)}>
            {reveal.imposters.length === 1 ? t('imposterWas') : t('impostersWere')}
          </h3>
          <ul className="players reveal-list">
            {reveal.imposters.map((id, index) => (
              <li key={id} className="stage-in pop-in" style={delay(imposterAt(index))}>
                <Avatar name={seatName(id)} color={seatColor(id)} />
                <span className="player-name">{seatName(id)}</span>
                <span className="spacer" />
                <span className="badge">{t('votesLabel', { n: counts.get(id) ?? 0 })}</span>
              </li>
            ))}
          </ul>
          <div className="reveal-word stage-in" style={delay(wordAt)}>
            <span className="muted">{t('theWord')}</span>
            <strong>{reveal.word}</strong>
            <span className="muted">{category(reveal.category)}</span>
          </div>
          <h2 className={`verdict center stage-in pop-in ${reveal.outcome}`} style={delay(verdictAt)}>
            {cancelled ? t('cancelled') : reveal.outcome === 'crew' ? t('crewWins') : t('impostersWin')}
          </h2>
          {cancelled && <p className="muted center">{t('cancelledHelp')}</p>}
          {reveal.guesses.map((guess) => (
            <p key={guess.playerId} className={guess.correct ? 'guess correct stage-in' : 'guess stage-in'} style={delay(restAt)}>
              {t('guessedLabel', { name: seatName(guess.playerId), text: guess.text })}
            </p>
          ))}
          <div className="votes-summary stage-in" style={delay(restAt)}>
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
        <div className="footer-actions stage-in" style={delay(restAt)}>
          {isHost ? (
            <>
              <button type="button" className="btn primary large shine" onClick={onNext}>
                {t('nextRound')}
                <small>{t('samePlayers')}</small>
              </button>
              <button type="button" className="btn secondary large" onClick={onLobby}>
                {t('backToLobby')}
              </button>
            </>
          ) : (
            <p className="muted center">{host && !host.connected ? t('hostAway', { name: host.name }) : t('waitingHostNext')}</p>
          )}
        </div>
        {staged && won && <Confetti wait={verdictAt} />}
      </div>
    );
  };

  return (
    <>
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
          {game.stage !== 'vote' && hintsCard()}
        </>
      )}
      <div className="footer-actions">
        <button type="button" className="btn secondary large" onClick={onLeave}>
          {t('leaveRoom')}
        </button>
      </div>
    </>
  );
}
