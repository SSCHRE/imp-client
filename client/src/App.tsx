import { useCallback, useEffect, useState } from 'react';
import { Home } from './components/Home';
import { JoinByLink } from './components/JoinByLink';
import { Room } from './components/Room';
import { useI18n, type Key } from './i18n';
import { useRoom } from './useRoom';

function codeFromPath() {
  const match = location.pathname.match(/^\/online\/(\d{6})\/?$/);
  return match ? match[1] : null;
}

export function App() {
  const { t } = useI18n();
  const [linkCode, setLinkCode] = useState(codeFromPath);
  const [error, setError] = useState('');

  const onError = useCallback((code: string) => setError(code), []);
  const {
    room,
    playerId,
    status,
    chat,
    pending,
    restoring,
    outdated,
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

  useEffect(() => {
    if (outdated) location.replace('/');
  }, [outdated]);

  const goHome = () => {
    history.pushState(null, '', '/');
    setLinkCode(null);
  };

  const handleLeave = () => {
    leave();
    goHome();
  };

  let screen;
  if (room) {
    screen = (
      <Room
        room={room}
        playerId={playerId}
        chat={chat}
        onChat={sendChat}
        onHint={sendHint}
        onGuess={guess}
        onVote={vote}
        onEndVote={endVote}
        onSettings={updateSettings}
        onStart={start}
        onNext={next}
        onLobby={toLobby}
        onLeave={handleLeave}
      />
    );
  } else if (restoring) {
    screen = <div className="splash">{t('connecting')}</div>;
  } else if (linkCode) {
    screen = <JoinByLink code={linkCode} pending={pending} onJoin={join} onBack={goHome} />;
  } else {
    screen = <Home pending={pending} onCreate={create} onJoin={join} />;
  }

  return (
    <>
      {screen}
      {status === 'closed' && <div className="banner-status" role="status">{t('reconnecting')}</div>}
      {error && <div className="toast error" role="alert">{t(`err_${error}` as Key)}</div>}
    </>
  );
}
