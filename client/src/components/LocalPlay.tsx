import { useEffect, useRef, useState } from 'react';
import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { newRound, type LocalRound, type LocalSetup } from '../local';
import { play } from '../sound';
import { useSecondsLeft } from '../useCountdown';
import { Avatar } from './Avatar';
import { Banner } from './Banner';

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
  const used = useRef(new Set<string>());
  const [roundNo, setRoundNo] = useState(1);
  const [round, setRound] = useState<LocalRound | null>(() => newRound(names.length, settings, used.current));
  const [step, setStep] = useState<Step>({ kind: 'deal', index: 0, shown: false });

  useEffect(() => {
    if (!round) onSetup();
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
        {isImposter ? (
          <section className="card role imposter" key={`card-${index}`}>
            <span className="role-label">{t('youAreImposter')}</span>
            {settings.hints ? (
              <>
                <strong className="role-word">{category(round.category)}</strong>
                <p className="role-help">{t('categoryHint', { name: t(`cat.${round.category}` as Key) })}</p>
              </>
            ) : (
              <p className="role-help">{t('noHint')}</p>
            )}
          </section>
        ) : (
          <section className="card role crew" key={`card-${index}`}>
            <span className="role-label">{t('yourWord')}</span>
            <strong className="role-word">{word}</strong>
            <p className="role-help">{t('crewHelp')}</p>
          </section>
        )}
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
        <div className="screen" key={`${roundNo}-${step.kind}`}>
          {step.kind === 'deal' && dealScreen(step.index, step.shown)}
          {step.kind === 'discuss' && (
            <Discussion
              starter={names[round.starter]}
              endsAt={step.endsAt}
              onReveal={() => {
                play('reveal');
                setStep({ kind: 'reveal' });
              }}
            />
          )}
          {step.kind === 'reveal' && (
            <>
              <section className="card result imposters">
                <h2 className="center">{t('theImposters')}</h2>
                <ul className="players reveal-list">
                  {round.imposters.map((index) => (
                    <li key={index}>
                      <Avatar name={names[index]} color={index} />
                      <span className="player-name">{names[index]}</span>
                    </li>
                  ))}
                </ul>
                <div className="reveal-word">
                  <span className="muted">{t('theWord')}</span>
                  <strong>{word}</strong>
                  <span className="muted">{category(round.category)}</span>
                </div>
              </section>
              <div className="footer-actions">
                <button type="button" className="btn primary large" onClick={nextRound}>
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

function Discussion({ starter, endsAt, onReveal }: { starter: string; endsAt: number; onReveal: () => void }) {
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
        <div className={seconds === 0 ? 'big-timer urgent' : seconds <= 10 ? 'big-timer warn' : 'big-timer'} role="timer">
          {seconds === 0 ? t('timeUp') : clock(seconds)}
        </div>
      </section>
      <button type="button" className="btn primary large" onClick={onReveal}>
        {t('revealImposters')}
      </button>
    </>
  );
}
