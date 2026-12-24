import { beforeEach, expect, it, vi } from 'vitest';
import type { AIsConfig } from '../getAI';

const { complete, services } = vi.hoisted(() => ({ complete: vi.fn(), services: { current: null as AIsConfig | null } }));
vi.mock('../ai/model-factory', () => ({ generateChatCompletion: complete }));
vi.mock('../getAI', () => ({ getAllAIServiceConfigs: async () => services.current }));

import { AINotConfiguredError } from '../ai/active-service';
import { translateByAI } from './ai-translator';

const service = (aiName: string, apiKey = 'key') => ({ aiName, apiKey, modelName: `${aiName}-model`, baseUrl: 'https://proxy' });

beforeEach(() => {
  complete.mockReset().mockResolvedValue(' 预算\n');
  vi.stubGlobal('chrome', { storage: { sync: { get: (_keys: string[], done: (result: object) => void) => done({}) } } });
});

it('asks the active service to translate into the target language', async () => {
  services.current = { active: 'openai', data: [service('deepseek'), service('openai')] };
  await expect(translateByAI('budget', 'zh')).resolves.toBe('预算');

  const [provider, config, messages] = complete.mock.calls[0];
  expect(provider).toBe('openai');
  expect(config).toEqual({ apiKey: 'key', baseURL: 'https://proxy', modelName: 'openai-model' });
  expect(messages.at(-1).content).toMatch(/中文.*budget$/);
});

it('says so when no service is set up or its key is missing', async () => {
  services.current = { active: '', data: [] };
  await expect(translateByAI('budget', 'zh')).rejects.toBeInstanceOf(AINotConfiguredError);
  services.current = { active: 'openai', data: [service('openai', ' ')] };
  await expect(translateByAI('budget', 'zh')).rejects.toBeInstanceOf(AINotConfiguredError);
  expect(complete).not.toHaveBeenCalled();
});

it('works without a key for a local server, and does not take an empty answer for a translation', async () => {
  services.current = { active: 'ollama', data: [service('ollama', '')] };
  await expect(translateByAI('budget', 'zh')).resolves.toBe('预算');
  complete.mockResolvedValue('');
  await expect(translateByAI('budget', 'zh')).rejects.toThrow('no translation');
});
