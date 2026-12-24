import { TranslateFailure, TranslationCenterAction, type TranslateFailureReason, type TranslateRequest, type TranslateResponse } from './translation-center';

/** A translation that did not come; `reason` tells what to do about it. */
export class TranslationError extends Error {
  constructor(readonly reason: TranslateFailureReason, message: string) {
    super(message);
    this.name = 'TranslationError';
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
  if (!response) throw new TranslationError(TranslateFailure.FAILED, 'Translation service unavailable');
  if (!response.ok) throw new TranslationError(response.reason, response.message);
  return response.text;
};

/** 清理单词，移除标点符号 */
export const cleanWord = (word: string): string => word.replace(/[.,!?;:]$/, '').trim();
