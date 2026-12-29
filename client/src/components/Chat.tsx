import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { reducedMotion, useMedia } from '../motion';
import type { ChatMessage, RoomView } from '../types';
import { Avatar } from './Avatar';
import { Timer, TimerBar } from './Timer';

interface Props {
  room: RoomView;
  messages: ChatMessage[];
  playerId: string;
  onSend: (text: string) => void;
  onHint: (text: string) => void;
  onGuess: (text: string) => void;
}

type Mode = 'chat' | 'hint' | 'guess';

const MAX_MESSAGE = 200;
const MAX_GUESS = 40;
const SUBMIT_GUARD = 600;
const REVEAL_HOLD = 2200;

function systemText(message: ChatMessage, t: ReturnType<typeof useI18n>['t']) {
  const params = { name: message.name ?? '', text: message.text ?? '', n: message.n ?? 0 };
  switch (message.event) {
    case 'joined':
      return t('joinedMsg', params);
    case 'left':
      return t('leftMsg', params);
    case 'host':
      return t('hostMsg', params);
    case 'reveal':
      return t(`sys_reveal_${message.outcome ?? 'cancelled'}` as Key);
    default:
      return t(`sys_${message.event}` as Key, params);
  }
}

function composerMode(room: RoomView, playerId: string): Mode {
  const { game, secret } = room;
  if (room.phase !== 'playing' || !game || !secret) return 'chat';
  if (game.stage === 'hints' && game.turnId === playerId) return 'hint';
  if (game.stage === 'guess' && secret.role === 'imposter' && !game.guessed) return 'guess';
  return 'chat';
}

export function Chat({ room, messages, playerId, onSend, onHint, onGuess }: Props) {
  const { t } = useI18n();
  const wide = useMedia('(min-width: 960px)');
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [behind, setBehind] = useState(false);
  const firstNew = useRef(messages.at(-1)?.id ?? 0);
  const [seen, setSeen] = useState(firstNew.current);
  const [released, setReleased] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const openedForTurn = useRef(false);
  const wantsFocus = useRef(false);
  const modeSince = useRef(0);

  const mode = composerMode(room, playerId);
  const game = room.phase === 'playing' ? room.game : null;
  const visible = wide || open;

  const held = messages.find((m) => m.event === 'reveal' && m.id > firstNew.current && m.id > released && !reducedMotion());
  const shown = held ? messages.filter((m) => m !== held) : messages;
  const last = shown.at(-1);
  const unread = shown.filter((m) => m.kind !== 'system' && m.id > seen && m.playerId !== playerId).length;

  const scrollDown = () => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    atBottom.current = true;
    setBehind(false);
  };

  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => setReleased(held.id), REVEAL_HOLD);
    return () => clearTimeout(timer);
  }, [held?.id]);

  useLayoutEffect(() => {
    if (!last) return;
    if (atBottom.current || last.playerId === playerId) scrollDown();
    else if (last.id > firstNew.current) setBehind(true);
  }, [last?.id]);

  useEffect(() => {
    if (visible && last) setSeen(last.id);
  }, [visible, last?.id]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const autoClose = room.phase === 'reveal' || (game?.stage === 'vote' && openedForTurn.current);
    if (autoClose) {
      openedForTurn.current = false;
      setOpen(false);
    }
  }, [room.phase, game?.stage]);

  useLayoutEffect(() => {
    setOpen(false);
  }, [room.round]);

  useLayoutEffect(() => {
    if (mode === 'chat') return;
    modeSince.current = Date.now();
    wantsFocus.current = true;
    setOpen((current) => {
      if (!current) openedForTurn.current = true;
      return true;
    });
  }, [mode]);

  useEffect(() => {
    if (!wantsFocus.current || !visible) return;
    wantsFocus.current = false;
    inputRef.current?.focus({ preventScroll: true });
  });

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || !visible) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [text, visible, mode]);

  const trimmed = text.trim();
  const tooLong = mode === 'guess' && trimmed.length > MAX_GUESS;

  const send = () => {
    if (!trimmed || tooLong) return;
    if (mode === 'hint') onHint(trimmed);
    else if (mode === 'guess') onGuess(trimmed.replace(/\s+/g, ' '));
    else onSend(trimmed);
    setText('');
    atBottom.current = true;
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    if (event.shiftKey && mode !== 'guess') return;
    event.preventDefault();
    if (mode !== 'chat' && Date.now() - modeSince.current < SUBMIT_GUARD) return;
    send();
  };

  const toggle = () => {
    openedForTurn.current = false;
    setOpen(!open);
  };

  const preview = () => {
    if (!last) return t('noMessages');
    if (last.kind === 'system') return systemText(last, t);
    return `${last.kind === 'hint' ? '🔍 ' : ''}${last.name}: ${last.text}`;
  };

  const bubble = (message: ChatMessage, index: number) => {
    const fresh = message.id > firstNew.current ? ' fresh' : '';
    if (message.kind === 'system') {
      return (
        <p key={message.id} className={`msg-system${fresh}`}>
          {systemText(message, t)}
        </p>
      );
    }
    const mine = message.playerId === playerId;
    const side = mine ? ' mine' : '';
    if (message.kind === 'hint') {
      return (
        <div key={message.id} className={`msg hint${side}${fresh}`}>
          <div className="bubble">
            <span className="hint-label">🔍 {t('hintFrom', { name: message.name ?? '' })}</span>
            <p>{message.text}</p>
          </div>
        </div>
      );
    }
    const before = shown[index - 1];
    const grouped = before?.kind === 'chat' && before.playerId === message.playerId;
    return (
      <div key={message.id} className={`msg${side}${grouped ? ' grouped' : ''}${fresh}`}>
        {!mine && (grouped ? <span className="avatar-gap" /> : <Avatar name={message.name ?? ''} color={message.color ?? 0} small />)}
        <div className="bubble">
          {!mine && !grouped && <span className="author">{message.name}</span>}
          <p>{message.text}</p>
        </div>
      </div>
    );
  };

  const reminder = () => {
    const { secret } = room;
    if (wide || !secret || mode === 'chat') return null;
    if (secret.role === 'imposter') {
      return (
        <p className="reminder imposter">
          {t('youAreImposter')}
          {secret.category && ` · ${findCategory(secret.category)?.emoji ?? ''} ${t(`cat.${secret.category}` as Key)}`}
        </p>
      );
    }
    return (
      <p className="reminder">
        {t('reminderWord')} <strong>{secret.word}</strong>
      </p>
    );
  };

  const waiting = game?.stage === 'hints' && mode === 'chat' && game.turnId !== playerId
    ? game.seats.find((s) => s.id === game.turnId)?.name
    : undefined;

  const placeholder = mode === 'hint' ? t('hintPlaceholder') : mode === 'guess' ? t('guessPlaceholder') : t('chatPlaceholder');

  return (
    <aside className={open ? 'chat-panel open' : 'chat-panel'} aria-label={t('chat')}>
      {wide ? (
        <h3 className="chat-title">{t('chat')}</h3>
      ) : (
        <button type="button" className="chat-bar" onClick={toggle} aria-expanded={open} aria-label={open ? t('closeChat') : t('openChat')}>
          <span className="chat-preview" key={open ? 'open' : last?.id}>
            {open ? t('chat') : preview()}
          </span>
          {!open && unread > 0 && (
            <span className="unread" key={unread} title={t('unread', { n: unread })}>
              {unread}
            </span>
          )}
          <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 15l6-6 6 6" />
          </svg>
        </button>
      )}
      <div className="chat-body">
        {reminder()}
        <div className="chat-feed">
          <div
            className="chat-list"
            ref={listRef}
            role="log"
            aria-label={t('chat')}
            onAnimationEnd={(e) => (e.target as HTMLElement).classList.remove('fresh')}
            onScroll={(e) => {
              const el = e.currentTarget;
              atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
              if (atBottom.current) setBehind(false);
            }}
          >
            {shown.map(bubble)}
          </div>
          {behind && (
            <button type="button" className="new-messages" onClick={scrollDown}>
              {t('newMessages')} ↓
            </button>
          )}
        </div>
        {waiting && (
          <p className="waiting-pill" key={waiting}>
            {t('waitingFor', { name: waiting })}
          </p>
        )}
        <form
          className={`composer ${mode}`}
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {mode !== 'chat' && game && (
            <>
              <div className="composer-strip" role="status">
                <span>{mode === 'hint' ? t('hintStrip') : t('guessStrip')}</span>
                <Timer endsAt={game.endsAt} />
              </div>
              <TimerBar endsAt={game.endsAt} duration={game.duration} />
            </>
          )}
          {tooLong && <p className="hint-error">{t('tooLong', { n: MAX_GUESS })}</p>}
          <div className="composer-row">
            <textarea
              ref={inputRef}
              className="input"
              rows={1}
              value={text}
              maxLength={mode === 'guess' ? MAX_GUESS : MAX_MESSAGE}
              placeholder={placeholder}
              aria-label={placeholder}
              enterKeyHint="send"
              onChange={(e) => setText(e.target.value.replace(/\n{3,}/g, '\n\n'))}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="btn primary" disabled={!trimmed || tooLong} onMouseDown={(e) => e.preventDefault()}>
              {mode === 'hint' ? t('giveHint') : mode === 'guess' ? t('guessBtn') : t('send')}
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
