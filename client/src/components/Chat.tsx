import { useEffect, useRef, useState } from 'react';
import { useI18n, type Key } from '../i18n';
import type { ChatMessage } from '../types';

interface Props {
  messages: ChatMessage[];
  playerId: string;
  onSend: (text: string) => void;
}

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

export function Chat({ messages, playerId, onSend }: Props) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <section className="card chat">
      <h3>{t('chat')}</h3>
      <div className="chat-list" ref={listRef} role="log" aria-label={t('chat')}>
        {messages.map((message) =>
          message.kind === 'system' ? (
            <p key={message.id} className="chat-system">
              {systemText(message, t)}
            </p>
          ) : (
            <p key={message.id} className={message.playerId === playerId ? 'chat-line mine' : 'chat-line'}>
              <strong>{message.name}</strong> {message.text}
            </p>
          ),
        )}
      </div>
      <form className="share" onSubmit={submit}>
        <input
          className="input"
          value={text}
          maxLength={200}
          placeholder={t('chatPlaceholder')}
          aria-label={t('chatPlaceholder')}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn primary" disabled={!text.trim()}>
          {t('send')}
        </button>
      </form>
    </section>
  );
}
