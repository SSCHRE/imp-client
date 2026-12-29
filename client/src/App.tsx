import { useCallback, useEffect, useState } from 'react';
import { Home } from './components/Home';
import { JoinByLink } from './components/JoinByLink';
import { Game } from './components/Game';
import { Lobby } from './components/Lobby';
import { LocalPlay } from './components/LocalPlay';
import { LocalSetup } from './components/LocalSetup';
import { useI18n, type Key } from './i18n';
import { loadSetup, saveSetup, type LocalSetup as Setup } from './local';
import { useRoom } from './useRoom';

const localPath = '/pass';

function codeFromPath() {
  const match = location.pathname.match(/^\/online\/(\d{6})\/?$/);
  return match ? match[1] : null;
}

export function App() {
  const { t, lang } = useI18n();
  const [linkCode, setLinkCode] = useState(codeFromPath);
  const [error, setError] = useState('');
  const [local, setLocal] = useState(() => location.pathname === localPath);
  const [setup, setSetup] = useState<Setup>(() => loadSetup(lang));
  const [playing, setPlaying] = useState(false);

  const onError = useCallback((code: string) => setError(code), []);
  const {
    room,
    playerId,
    status,
    chat,
    pending,
    restoring,
    create,
    join,
    updateSettings,
    start,
    next,
    toLobby,
    sendHint,
    vote,
    endVote,
    guess,
    sendChat,
    leave,
  } = useRoom(onError);

  useEffect(() => {
    const onPop = () => {
      setLinkCode(codeFromPath());
      setLocal(location.pathname === localPath);
      setPlaying(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 4000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (room && location.pathname !== `/online/${room.code}`) {
      history.replaceState(null, '', `/online/${room.code}`);
    }
  }, [room?.code]);

  const goHome = () => {
    history.pushState(null, '', '/');
    setLinkCode(null);
    setLocal(false);
    setPlaying(false);
  };

  const openLocal = () => {
    history.pushState(null, '', localPath);
    setLocal(true);
  };

  const startLocal = (next: Setup) => {
    saveSetup(next);
    setSetup(next);
    setPlaying(true);
  };

  const handleLeave = () => {
    leave();
    goHome();
  };

  let screen;
  if (local) {
    screen = playing ? (
      <LocalPlay setup={setup} onSetup={() => setPlaying(false)} onHome={goHome} />
    ) : (
      <LocalSetup initial={setup} onStart={startLocal} onBack={goHome} />
    );
  } else if (room?.game && room.phase !== 'lobby') {
    screen = (
      <Game
        room={room}
        game={room.game}
        playerId={playerId}
        chat={chat}
        onHint={sendHint}
        onVote={vote}
        onEndVote={endVote}
        onGuess={guess}
        onChat={sendChat}
        onNext={next}
        onLobby={toLobby}
        onLeave={handleLeave}
      />
    );
  } else if (room) {
    screen = (
      <Lobby
        room={room}
        playerId={playerId}
        chat={chat}
        onChat={sendChat}
        onSettings={updateSettings}
        onStart={start}
        onLeave={handleLeave}
      />
    );
  } else if (restoring) {
    screen = <div className="splash">{t('connecting')}</div>;
  } else if (linkCode) {
    screen = <JoinByLink code={linkCode} pending={pending} onJoin={join} onBack={goHome} />;
  } else {
    screen = <Home pending={pending} onCreate={create} onJoin={join} onLocal={openLocal} />;
  }

  return (
    <>
      {screen}
      {status === 'closed' && <div className="banner-status" role="status">{t('reconnecting')}</div>}
      {error && <div className="toast error" role="alert">{t(`err_${error}` as Key)}</div>}
    </>
  );
}
