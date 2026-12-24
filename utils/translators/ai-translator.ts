import { getTranslationPrompt } from '~/constant';
import { askOnce } from '../ai/active-service';

/** Translates with the AI service the user chose. Runs in the background translation center, so it shows nothing itself. */
export const translateByAI = async (text: string, targetLanguage: string): Promise<string> => {
  const translation = (await askOnce(getTranslationPrompt(targetLanguage) + text)).trim();
  if (!translation) throw new Error('The AI service returned no translation');
  return translation;
};
