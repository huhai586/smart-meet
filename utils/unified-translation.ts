import { getCurrentUILanguage } from '../hooks/useUILanguage';
import { showAISetupDialog } from './ai-setup-dialog';
import { withGlobalLoading } from './global-loading';
import { getTranslation } from './i18n';
import { promptLocalModelDownload } from './local-model-prompt';
import messageManager from './message-manager';
import { TranslateFailure, type TranslateFailureReason } from './translation-center';
import { TranslationError, cleanWord, requestTranslation } from './translation-client';

export interface TranslateOptions {
  /** The caller shows the error itself. */
  silent?: boolean;
  /** Text the translated text came from; lets language detection see more than a single word. */
  context?: string;
}

/** What to tell the user about each failure (a translation key). */
const FAILURE_MESSAGE: Record<Exclude<TranslateFailureReason, typeof TranslateFailure.LOCAL_MODEL_MISSING>, string> = {
  [TranslateFailure.AI_NOT_CONFIGURED]: 'ai_service_not_configured_message',
  [TranslateFailure.RATE_LIMITED]: 'google_translate_rate_limit_error',
  [TranslateFailure.NETWORK]: 'translation_network_error',
  [TranslateFailure.UNAUTHORIZED]: 'translation_service_unauthorized',
  [TranslateFailure.FAILED]: 'translation_service_unavailable',
};

/**
 * Translates with the service the user chose, for pages that can show messages (content scripts use
 * translation-client instead). A failure is thrown with a localized message.
 */
export const translateText = async (text: string, { silent, context }: TranslateOptions = {}): Promise<string> => {
  if (!text?.trim()) throw new Error('Text to translate cannot be empty');

  try {
    return await withGlobalLoading(() => requestTranslation(text, context));
  } catch (error) {
    const reason = error instanceof TranslationError ? error.reason : TranslateFailure.FAILED;
    // Announced with a link to the settings; another message would only replace it.
    if (reason === TranslateFailure.LOCAL_MODEL_MISSING) throw await promptLocalModelDownload();

    console.error('[translateText] Translation error:', error);
    const message = getTranslation(FAILURE_MESSAGE[reason], (await getCurrentUILanguage()).code);
    // A missing AI service gets a dialog that leads to its settings instead
    if (reason === TranslateFailure.AI_NOT_CONFIGURED) void showAISetupDialog();
    else if (!silent) messageManager.error(message);
    throw new TranslationError(reason, message);
  }
};

/** Translates one word, without the punctuation around it. */
export const translateWord = (word: string, options?: TranslateOptions): Promise<string> =>
  translateText(cleanWord(word), options);
