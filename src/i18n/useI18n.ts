import { useAppSelector } from '../app/store';
import { translations, Language } from './translations';

export const useI18n = () => {
  const language = useAppSelector((state) => state.settings?.language || 'vi') as Language;
  const t = translations[language] || translations.vi;

  return {
    t,
    language,
    isVietnamese: language === 'vi',
    isEnglish: language === 'en',
  };
};
