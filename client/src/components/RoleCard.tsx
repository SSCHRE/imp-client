import { findCategory } from '../categories';
import { useI18n, type Key } from '../i18n';
import { delay } from '../motion';

interface Props {
  imposter: boolean;
  word: string | null;
  category: string | null;
  flip: boolean;
  wait?: number;
}

export function RoleCard({ imposter, word, category, flip, wait = 0 }: Props) {
  const { t } = useI18n();
  const name = category ? t(`cat.${category}` as Key) : '';
  const classes = ['flip', imposter ? 'imposter' : 'crew', flip ? 'animate' : ''].join(' ');

  return (
    <div className={classes} style={delay(wait)}>
      <div className="flip-inner">
        <section className={imposter ? 'card role imposter' : 'card role crew'}>
          {imposter ? (
            <>
              <span className="role-label">{t('youAreImposter')}</span>
              {category ? (
                <>
                  <strong className="role-word">
                    {findCategory(category)?.emoji} {name}
                  </strong>
                  <p className="role-help">{t('categoryHint', { name })}</p>
                </>
              ) : (
                <p className="role-help">{t('noHint')}</p>
              )}
            </>
          ) : (
            <>
              <span className="role-label">{t('yourWord')}</span>
              <strong className="role-word">{word}</strong>
              <p className="role-help">{t('crewHelp')}</p>
            </>
          )}
        </section>
        {flip && (
          <div className="flip-back" aria-hidden="true">
            ?
          </div>
        )}
      </div>
    </div>
  );
}
