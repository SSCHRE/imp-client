import { useEffect, useRef, useState } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { newRound, type LocalRound, type LocalSetup } from '../local';
import { loadRecentWords, rememberWord } from '../recentWords';
import { play } from '../sound';
import { delay } from '../motion';
import { useSecondsLeft } from '../useCountdown';
import { Avatar } from './Avatar';
import { Banner } from './Banner';
import { RoleCard } from './RoleCard';
import { TimerBar } from './Timer';

interface Props {
  setup: LocalSetup;
  onSetup: () => void;
  onHome: () => void;
}

type Step = { kind: 'deal'; index: number; shown: boolean } | { kind: 'discuss'; endsAt: number } | { kind: 'reveal' };

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function LocalPlay({ setup, onSetup, onHome }: Props) {
  const { t } = useI18n();
  const { names, settings } = setup;
  const used = useRef(new Set(loadRecentWords()));
  const [roundNo, setRoundNo] = useState(1);
  const [round, setRound] = useState<LocalRound | null>(() => newRound(names.length, settings, used.current));
  const [step, setStep] = useState<Step>({ kind: 'deal', index: 0, shown: false });

  useEffect(() => {
    if (!round) onSetup();
  }, [round]);

  useEffect(() => {
    if (round) rememberWord(round.word.en, round.word.nl);
  }, [round]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [roundNo, step.kind]);

  if (!round) return null;

  const category = (id: string) => `${findCategory(id)?.emoji ?? ''} ${t(`cat.${id}` as Key)}`;
  const word = round.word[settings.lang];

  const nextRound = () => {
    setRound(newRound(names.length, settings, used.current));
    setRoundNo((n) => n + 1);
    setStep({ kind: 'deal', index: 0, shown: false });
    play('tap');
  };

  const dealScreen = (index: number, shown: boolean) => {
    const isImposter = round.imposters.includes(index);
    const last = index === names.length - 1;
    if (!shown) {
      return (
        <section className="card pass-card" key={`pass-${index}`}>
          <span className="pill">{t('cardOf', { i: index + 1, n: names.length })}</span>
          <span className="role-label">{t('passTo')}</span>
          <Avatar name={names[index]} color={index} />
          <strong className="pass-name">{names[index]}</strong>
          <p className="muted">{t('lookAway')}</p>
          <button
            type="button"
            className="btn primary large"
            onClick={() => {
              play('flip');
              setStep({ kind: 'deal', index, shown: true });
            }}
          >
            {t('tapToSee')}
          </button>
        </section>
      );
    }
    return (
      <>
        <RoleCard
          key={index}
          imposter={isImposter}
          word={word}
          category={isImposter && !settings.hints ? null : round.category}
          flip
        />
        <button
          type="button"
          className="btn primary large"
          onClick={() => {
            play('hide');
            setStep(
              last
                ? { kind: 'discuss', endsAt: Date.now() + setup.minutes * 60_000 }
                : { kind: 'deal', index: index + 1, shown: false },
            );
          }}
        >
          {last ? t('hideLast') : t('hideNext', { name: names[index + 1] })}
        </button>
      </>
    );
  };

  return (
    <div className="page">
      <Banner compact />
      <main className="container">
        <div className="row game-head">
          <span className="pill">{t('round', { n: roundNo })}</span>
          <span className="muted">{t('imposterOf', { n: round.imposters.length, total: names.length })}</span>
        </div>
        <div
          className={step.kind === 'reveal' ? 'screen reveal staged' : 'screen'}
          key={`${roundNo}-${step.kind}-${step.kind === 'deal' ? `${step.index}-${step.shown}` : ''}`}
        >
          {step.kind === 'deal' && dealScreen(step.index, step.shown)}
          {step.kind === 'discuss' && (
            <Discussion
              starter={names[round.starter]}
              endsAt={step.endsAt}
              duration={setup.minutes * 60_000}
              onReveal={() => {
                play('reveal');
                setStep({ kind: 'reveal' });
              }}
            />
          )}
          {step.kind === 'reveal' && (
            <>
              <section className="card result">
                <h2 className="center stage-in" style={delay(0)}>
                  {round.imposters.length === 1 ? t('imposterWas') : t('impostersWere')}
                </h2>
                <ul className="players reveal-list">
                  {round.imposters.map((index, i) => (
                    <li key={index} className="stage-in pop-in" style={delay(600 + i * 350)}>
                      <Avatar name={names[index]} color={index} />
                      <span className="player-name">{names[index]}</span>
                    </li>
                  ))}
                </ul>
                <div className="reveal-word stage-in" style={delay(1050 + (round.imposters.length - 1) * 350)}>
                  <span className="muted">{t('theWord')}</span>
                  <strong>{word}</strong>
                  <span className="muted">{category(round.category)}</span>
                </div>
              </section>
              <div className="footer-actions stage-in" style={delay(1400 + (round.imposters.length - 1) * 350)}>
                <button type="button" className="btn primary large shine" onClick={nextRound}>
                  {t('nextRound')}
                  <small>{t('samePlayers')}</small>
                </button>
                <button type="button" className="btn secondary large" onClick={onSetup}>
                  {t('changeSetup')}
                </button>
                <button type="button" className="btn secondary large" onClick={onHome}>
                  {t('backHome')}
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

interface DiscussionProps {
  starter: string;
  endsAt: number;
  duration: number;
  onReveal: () => void;
}

function Discussion({ starter, endsAt, duration, onReveal }: DiscussionProps) {
  const { t } = useI18n();
  const seconds = useSecondsLeft(endsAt) ?? 0;

  useEffect(() => {
    if (seconds === 0) play('timeUp');
  }, [seconds === 0]);

  return (
    <>
      <section className="card center">
        <h2>{t('discussTitle')}</h2>
        <p className="turn-banner">{t('startsBy', { name: starter })}</p>
        <p className="muted">{t('discussHelp')}</p>
        <div className={seconds === 0 ? 'big-timer urgent' : seconds <= 10 ? (seconds <= 5 ? 'big-timer warn pulse' : 'big-timer warn') : 'big-timer'} role="timer">
          {seconds === 0 ? t('timeUp') : clock(seconds)}
        </div>
        <TimerBar endsAt={endsAt} duration={duration} />
      </section>
      <button type="button" className="btn primary large" onClick={onReveal}>
        {t('revealImposters')}
      </button>
    </>
  );
}
