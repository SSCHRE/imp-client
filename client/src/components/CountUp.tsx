import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { reducedMotion } from '../motion';

export function CountUp({ from, to, wait }: { from: number; to: number; wait: number }) {
  const { t } = useI18n();
  const [value, setValue] = useState(() => (reducedMotion() ? to : from));

  useEffect(() => {
    if (value === to) return;
    const timer = setTimeout(() => setValue(value + Math.sign(to - value)), value === from ? wait : 200);
    return () => clearTimeout(timer);
  }, [value, to]);

  return (
    <span className="score" key={value}>
      {t('points', { n: value })}
    </span>
  );
}
