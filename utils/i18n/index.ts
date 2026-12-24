import { useCallback, useSyncExternalStore } from "react"
import en from './translations/en.json';
import { getCurrentUILanguage } from '../../hooks/useUILanguage';
import type { Language } from '../languages';
import { onConfigChanged } from '../appConfig';
import { getLanguageByCode } from '../languages';

type Translations = Record<string, string>;

const DEFAULT_LANGUAGE = 'en';
/** Where the build puts the files (see web_accessible_resources in package.json). */
const TRANSLATIONS_PATH = 'utils/i18n/translations';

// English is part of every bundle, as the fallback; the other languages are read from their file when used.
const tables: Record<string, Translations> = { [DEFAULT_LANGUAGE]: en };
const loading: Record<string, Promise<void>> = {};

const readTranslations = async (langCode: string): Promise<void> => {
  try {
    const response = await fetch(chrome.runtime.getURL(`${TRANSLATIONS_PATH}/${langCode}.json`));
    tables[langCode] = await response.json();
  } catch (error) {
    console.error(`Failed to load the ${langCode} translations`, error);
  } finally {
    delete loading[langCode];
  }
};

/** Makes getTranslation know `langCode`. Until then, or if it fails, texts are in English. */
export const loadTranslations = async (langCode: string): Promise<void> => {
  if (tables[langCode]) return;
  await (loading[langCode] ??= readTranslations(langCode));
};

// 获取翻译文本
export const getTranslation = (key: string, langCode: string, params?: Record<string, string>): string => {
  let text = tables[langCode]?.[key] || tables[DEFAULT_LANGUAGE][key] || key;

  // 替换参数
  if (params) {
    Object.entries(params).forEach(([paramKey, paramValue]) => {
      text = text.replace(`{${paramKey}}`, paramValue);
    });
  }

  return text;
};

// The UI language of this page, shared by every component: each caption line has several that translate,
// so they must not load and listen on their own.
let currentCode = DEFAULT_LANGUAGE;
let requestedCode = DEFAULT_LANGUAGE;
let started = false;
const listeners = new Set<() => void>();

/** Switches this page to `language` once its texts are loaded. */
export const activateLanguage = async ({ code }: Language): Promise<void> => {
  requestedCode = code;
  await loadTranslations(code);
  if (code !== requestedCode || code === currentCode) return; // switched again meanwhile, or nothing new
  currentCode = code;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  if (!started) {
    started = true;
    void getCurrentUILanguage(); // activates it
    onConfigChanged((changes) => {
      if (changes.uiLanguage) void activateLanguage(getLanguageByCode(changes.uiLanguage.value));
    });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// 翻译函数，使用当前UI语言
export const t = (key: string, params?: Record<string, string>): string => getTranslation(key, currentCode, params);

// i18n Hook
export const useI18n = () => {
  const langCode = useSyncExternalStore(subscribe, () => currentCode);

  const translate = useCallback((key: string, params?: Record<string, string>): string => {
    return getTranslation(key, langCode, params);
  }, [langCode]);

  return {
    t: translate,
    langCode
  };
};

export default useI18n;
