import { useI18n, type Lang } from '../i18n';
import { Segmented } from './Segmented';

const options: { value: Lang; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'nl', label: 'NL' },
];

export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  return <Segmented className="lang" label={t('language')} options={options} value={lang} onChange={setLang} />;
}
