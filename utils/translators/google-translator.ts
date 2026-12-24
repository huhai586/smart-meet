import { translate } from '@vitalets/google-translate-api';
import { getCurrentLanguage } from '../../hooks/useTranslationLanguage';
import { RequestError } from '../request';

/**
 * Google翻译服务工具函数. Runs in the background translation center, so it shows nothing itself:
 * the page that asked turns the thrown error into a message.
 */
export const translateByGoogle = async (text: string): Promise<string> => {
  const targetLanguage = await getCurrentLanguage();
  try {
    // Google detects the source language better than we can tell it, so it always gets 'auto'.
    const result = await translate(text, { from: 'auto', to: targetLanguage.code });
    return result.text;
  } catch (error) {
    // The library puts the HTTP status on its errors; without one no answer came back.
    const { status, message } = error as Error & { status?: number };
    throw new RequestError(message, status);
  }
};
