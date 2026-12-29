import { useMemo } from 'react';
import { useI18n } from '../i18n';
import { useSecondsLeft } from '../useCountdown';

export function Timer({ endsAt }: { endsAt: number | null }) {
  const { t } = useI18n();
  const seconds = useSecondsLeft(endsAt);
  if (seconds === null) return null;
  const label = t('secondsLeft', { n: seconds });
  return (
    <span className={seconds <= 5 ? 'timer urgent' : 'timer'} role="timer" aria-label={label}>
      {label}
    </span>
  );
}

function Bar({ endsAt, duration }: { endsAt: number; duration: number }) {
  const offset = useMemo(() => Math.min(0, endsAt - Date.now() - duration), []);
  const seconds = useSecondsLeft(endsAt) ?? 0;
  return (
    <div className={seconds <= 5 ? 'timer-bar urgent' : 'timer-bar'} aria-hidden="true">
      <span style={{ animationDuration: `${duration}ms`, animationDelay: `${offset}ms` }} />
    </div>
  );
}

export function TimerBar({ endsAt, duration }: { endsAt: number | null; duration: number | null }) {
  if (endsAt === null || !duration) return null;
  return <Bar key={endsAt} endsAt={endsAt} duration={duration} />;
}
