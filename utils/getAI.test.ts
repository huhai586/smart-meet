import { describe, expect, it } from 'vitest';
import { isActiveProviderUsable, type AIsConfig } from './getAI';

const needsKey = (id: string) => id !== 'ollama';
const config = (active: string, data: AIsConfig['data']): AIsConfig => ({ active, data });
const service = (aiName: string, apiKey: string) => ({ aiName, apiKey, modelName: 'm' });

describe('isActiveProviderUsable', () => {
    it('is usable with an API key on the active provider', () => {
        expect(isActiveProviderUsable(config('openai', [service('openai', 'sk-1')]), needsKey)).toBe(true);
    });

    it('is not usable without a key, with only spaces, or with no active provider', () => {
        expect(isActiveProviderUsable(config('openai', [service('openai', '')]), needsKey)).toBe(false);
        expect(isActiveProviderUsable(config('openai', [service('openai', '  ')]), needsKey)).toBe(false);
        expect(isActiveProviderUsable(config('', [service('openai', 'sk-1')]), needsKey)).toBe(false);
        expect(isActiveProviderUsable(config('openai', [service('deepseek', 'sk-1')]), needsKey)).toBe(false);
    });

    it('is usable without a key when the provider needs none', () => {
        expect(isActiveProviderUsable(config('ollama', [service('ollama', '')]), needsKey)).toBe(true);
    });
});
