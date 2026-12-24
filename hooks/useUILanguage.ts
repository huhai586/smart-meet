import { useState, useEffect } from 'react';
import { defaultLanguage, getLanguageByCode, supportedLanguages } from '../utils/languages';
import type { Language } from '../utils/languages';
import { activateLanguage } from '../utils/i18n';
import { getConfigValue, setConfigValue, onConfigChanged } from '~/utils/appConfig';

// 默认UI语言设置为英文
const defaultUILanguage: Language = supportedLanguages.find(lang => lang.code === 'en') || defaultLanguage;

/**
 * Hook to manage UI language
 */
export const useUILanguage = (): [Language, (language: Language) => void] => {
  const [language, setLanguageState] = useState<Language>(defaultUILanguage);

  useEffect(() => {
    getConfigValue('uiLanguage').then((code) => {
      if (code) {
        const lang = getLanguageByCode(code);
        setLanguageState(lang);
        activateLanguage(lang);
      } else {
        setLanguageState(defaultUILanguage);
        activateLanguage(defaultUILanguage);
      }
    });

    const unsubscribe = onConfigChanged((changes) => {
      if (changes.uiLanguage) {
        const code = (changes.uiLanguage as { value: string }).value;
        const lang = getLanguageByCode(code);
        setLanguageState(lang);
        activateLanguage(lang);
      }
    });
    return unsubscribe;
  }, []);

  const setLanguage = (newLanguage: Language) => {
    setLanguageState(newLanguage);
    activateLanguage(newLanguage);
    setConfigValue('uiLanguage', newLanguage.code);
  };

  return [language, setLanguage];
};

/**
 * Get current UI language; its translations are loaded once this resolves
 */
export const getCurrentUILanguage = async (): Promise<Language> => {
  const code = await getConfigValue('uiLanguage');
  if (code) {
    const lang = getLanguageByCode(code);
    await activateLanguage(lang);
    return lang;
  }
  await activateLanguage(defaultUILanguage);
  await setConfigValue('uiLanguage', defaultUILanguage.code);
  return defaultUILanguage;
};

export default useUILanguage;
