import { TranslateFailure, TranslationCenterAction, type TranslateRequest, type TranslateResponse } from './translation-center';

/** The on-device model for this language pair is not downloaded. */
export class LocalModelMissingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalModelMissingError';
  }
}

/**
 * Has the background translation center translate `text`. It shows nothing and brings in no UI library,
 * so content scripts can use it; how to report an error is up to the caller.
 * @param context - the text `text` was cut from; language detection needs more than a single word
 */
export const requestTranslation = async (text: string, context?: string): Promise<string> => {
  const request: TranslateRequest = { action: TranslationCenterAction.TRANSLATE, text, context };
  const response = (await chrome.runtime.sendMessage(request)) as TranslateResponse | undefined;
  if (!response) throw new Error('Translation service unavailable');
  if (response.ok) return response.text;
  // Without strictNullChecks TypeScript does not narrow on `ok`.
  const failure = response as Extract<TranslateResponse, { ok: false }>;
  if (failure.reason === TranslateFailure.LOCAL_MODEL_MISSING) throw new LocalModelMissingError(failure.message);
  throw new Error(failure.message);
};

/** 清理单词，移除标点符号 */
export const cleanWord = (word: string): string => word.replace(/[.,!?;:]$/, '').trim();
