import { getAnalysisPrompt, getPolishPrompt } from '../constant';
import { Actions } from '~components/captions/types';
import { getCurrentLanguage } from '../hooks/useTranslationLanguage';
import { askOnce } from './ai/active-service';
import { withGlobalLoading } from './global-loading';
import { detectLanguage } from './language-detector';

/** What the AI can do with one caption. Translation goes through the translation center instead. */
export type CaptionAIAction = Actions.POLISH | Actions.ANALYSIS;

const askAI = (action: CaptionAIAction, text: string): Promise<string> =>
  withGlobalLoading(async () => {
    const language = detectLanguage(text);
    const prompt = action === Actions.POLISH
      ? getPolishPrompt(language)
      : getAnalysisPrompt(language, (await getCurrentLanguage()).code);
    return askOnce(prompt + text);
  });

export default askAI;
