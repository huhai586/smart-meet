import { getTranslationPrompt } from '~/constant';
import { generateChatCompletion } from '../ai/model-factory';
import { providerRegistry } from '../ai/provider-registry';
import { getAllAIServiceConfigs } from '../getAI';

/** No AI service is set up, or its API key is missing. */
export class AINotConfiguredError extends Error {
  constructor() {
    super('AI service not configured');
    this.name = 'AINotConfiguredError';
  }
}

/** Translates with the AI service the user chose. Runs in the background translation center, so it shows nothing itself. */
export const translateByAI = async (text: string, targetLanguage: string): Promise<string> => {
  await providerRegistry.loadCustomProviders();
  const { active, data } = await getAllAIServiceConfigs();
  const service = data.find((config) => config.aiName === active) ?? data[0];
  const needsKey = providerRegistry.getById(service?.aiName)?.requiresApiKey ?? true;
  if (!service || (needsKey && !service.apiKey?.trim())) throw new AINotConfiguredError();

  const answer = await generateChatCompletion(
    service.aiName,
    { apiKey: service.apiKey, baseURL: service.baseUrl, modelName: service.modelName },
    [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: getTranslationPrompt(targetLanguage) + text },
    ],
  );
  const translation = answer.trim();
  if (!translation) throw new Error('The AI service returned no translation');
  return translation;
};
