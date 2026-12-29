import { useRef, useState } from 'react';
import { useI18n } from '../i18n';
import type { ChatMessage, RoomSettings, RoomView } from '../types';
import { Banner } from './Banner';
import { Chat } from './Chat';
import { Game } from './Game';
import { Lobby } from './Lobby';

interface Props {
  room: RoomView;
  playerId: string;
  chat: ChatMessage[];
  onChat: (text: string) => void;
  onHint: (text: string) => void;
  onGuess: (text: string) => void;
  onVote: (target: string) => void;
  onEndVote: () => void;
  onSettings: (settings: RoomSettings) => void;
  onStart: () => void;
  onNext: () => void;
  onLobby: () => void;
  onLeave: () => void;
}

function RoundSplash({ round }: { round: number }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  if (done) return null;
  return (
    <div className="round-splash" aria-hidden="true" onAnimationEnd={(e) => e.target === e.currentTarget && setDone(true)}>
      <strong>{t('round', { n: round })}</strong>
    </div>
  );
}

export function Room(props: Props) {
  const { room, playerId, chat } = props;
  const mounted = useRef({ round: room.round, phase: room.phase });
  const intro = room.round !== mounted.current.round;
  const staged = intro || mounted.current.phase !== 'reveal';
  const game = room.phase !== 'lobby' ? room.game : null;

  return (
    <div className="page room">
      <div className="room-main">
        <Banner compact />
        <main className="container">
          <div className="screen" key={game ? `game-${room.round}` : 'lobby'}>
            {game ? (
              <Game
                room={room}
                game={game}
                playerId={playerId}
                intro={intro}
                staged={staged}
                onVote={props.onVote}
                onEndVote={props.onEndVote}
                onNext={props.onNext}
                onLobby={props.onLobby}
                onLeave={props.onLeave}
              />
            ) : (
              <Lobby
                room={room}
                playerId={playerId}
                onSettings={props.onSettings}
                onStart={props.onStart}
                onLeave={props.onLeave}
              />
            )}
          </div>
        </main>
      </div>
      <Chat
        key={room.code}
        room={room}
        messages={chat}
        playerId={playerId}
        onSend={props.onChat}
        onHint={props.onHint}
        onGuess={props.onGuess}
      />
      {intro && room.phase === 'playing' && <RoundSplash key={room.round} round={room.round} />}
    </div>
  );
}
