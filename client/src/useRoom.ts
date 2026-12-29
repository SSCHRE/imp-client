import { useCallback, useEffect, useRef, useState } from 'react';
import { loadRecentWords } from './recentWords';
import { clearSession, loadSession, saveSession } from './session';
import type { ChatMessage, ClientMessage, RoomSettings, RoomView, ServerMessage } from './types';

export type Status = 'connecting' | 'open' | 'closed';

function socketUrl() {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${location.host}/ws`;
}

function stamp(room: RoomView): RoomView {
  if (!room.game) return room;
  const { timeLeft } = room.game;
  return { ...room, game: { ...room.game, endsAt: timeLeft === null ? null : Date.now() + timeLeft } };
}

export function useRoom(onError: (code: string) => void) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [playerId, setPlayerId] = useState('');
  const [status, setStatus] = useState<Status>('connecting');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [restoring, setRestoring] = useState(() => loadSession() !== null);

  const [outdated, setOutdated] = useState(false);
  const buildRef = useRef<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const queueRef = useRef<ClientMessage[]>([]);
  const errorRef = useRef(onError);
  const roomCodeRef = useRef<string | null>(null);
  errorRef.current = onError;
  roomCodeRef.current = room?.code ?? null;

  const rawSend = (message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    else queueRef.current.push(message);
  };

  useEffect(() => {
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      setStatus('connecting');
      const socket = new WebSocket(socketUrl());
      socketRef.current = socket;

      socket.onopen = () => {
        setStatus('open');
        const session = loadSession();
        if (session) {
          socket.send(JSON.stringify({ type: 'rejoin', code: session.code, token: session.token }));
        }
        const queued = queueRef.current;
        queueRef.current = [];
        queued.forEach((m) => socket.send(JSON.stringify(m)));
      };

      socket.onmessage = (event) => {
        const msg = JSON.parse(event.data) as ServerMessage;
        switch (msg.type) {
          case 'hello':
            if (buildRef.current !== null && buildRef.current !== msg.build) setOutdated(true);
            buildRef.current = msg.build;
            break;
          case 'joined':
            saveSession({ code: msg.room.code, token: msg.token });
            setPlayerId(msg.playerId);
            setRoom(stamp(msg.room));
            setChat(msg.chat);
            setPending(false);
            setRestoring(false);
            break;
          case 'state':
            setRoom(stamp(msg.room));
            break;
          case 'chat':
            setChat((list) => [...list.slice(-99), msg.message]);
            break;
          case 'left':
            clearSession();
            setRoom(null);
            setChat([]);
            break;
          case 'error':
            setPending(false);
            if (msg.code === 'session_expired') {
              clearSession();
              setRestoring(false);
              setRoom(null);
            }
            errorRef.current(msg.code);
            break;
        }
      };

      socket.onclose = () => {
        if (closed) return;
        setStatus('closed');
        retry = setTimeout(connect, 1500);
      };
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      socketRef.current?.close();
    };
  }, []);

  const create = useCallback((name: string, settings: RoomSettings) => {
    setPending(true);
    rawSend({ type: 'create', name, settings, recent: loadRecentWords() });
  }, []);

  const join = useCallback((code: string, name: string) => {
    setPending(true);
    rawSend({ type: 'join', code, name });
  }, []);

  const updateSettings = useCallback((settings: RoomSettings) => {
    setRoom((current) => (current ? { ...current, settings } : current));
    rawSend({ type: 'settings', settings });
  }, []);

  const start = useCallback(() => rawSend({ type: 'start' }), []);

  const next = useCallback(() => rawSend({ type: 'next' }), []);
  const toLobby = useCallback(() => rawSend({ type: 'lobby' }), []);
  const sendHint = useCallback((text: string) => rawSend({ type: 'hint', text }), []);
  const vote = useCallback((target: string) => rawSend({ type: 'vote', target }), []);
  const endVote = useCallback(() => rawSend({ type: 'endVote' }), []);
  const guess = useCallback((text: string) => rawSend({ type: 'guess', text }), []);
  const sendChat = useCallback((text: string) => rawSend({ type: 'chat', text }), []);

  const leave = useCallback(() => {
    clearSession();
    rawSend({ type: 'leave' });
    setRoom(null);
    setChat([]);
  }, []);

  return {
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
  };
}
