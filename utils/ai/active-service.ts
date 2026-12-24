import type { AIServiceConfig } from '../appConfig';
import { getAllAIServiceConfigs } from '../getAI';
import { generateChatCompletion, type ChatMessage } from './model-factory';
import { providerRegistry } from './provider-registry';

/** No AI service is set up, or its API key is missing. */
export class AINotConfiguredError extends Error {
  constructor() {
    super('AI service not configured');
    this.name = 'AINotConfiguredError';
  }
}

/** The service the user chose, or the first one set up when none is chosen. */
export const getActiveService = async (): Promise<AIServiceConfig> => {
  const { active, data } = await getAllAIServiceConfigs();
  const service = data.find((config) => config.aiName === active) ?? data[0];
  if (!service) throw new AINotConfiguredError();
  const needsKey = providerRegistry.getById(service.aiName)?.requiresApiKey ?? true;
  if (needsKey && !service.apiKey?.trim()) throw new AINotConfiguredError();
  return service;
};

/**
 * Sends the messages to the chosen service (or the one given) and returns its answer. The settings are read
 * for each call, so there is nothing to start or to refresh when they change.
 */
export const askActiveService = async (messages: ChatMessage[], service?: AIServiceConfig): Promise<string> => {
  const { aiName, apiKey, baseUrl, modelName } = service ?? (await getActiveService());
  return generateChatCompletion(aiName, { apiKey, baseURL: baseUrl, modelName }, messages);
};

/** One question without any context. */
export const askOnce = (prompt: string): Promise<string> =>
  askActiveService([
    { role: 'system', content: 'You are a helpful assistant.' },
    { role: 'user', content: prompt },
  ]);
