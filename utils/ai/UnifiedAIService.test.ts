import { beforeEach, describe, expect, it, vi } from 'vitest';
import dayjs from 'dayjs';

const captions = vi.hoisted(() => ({ current: [] as { talkContent: string }[] }));
const sent = vi.hoisted(() => [] as { role: string; content: string }[][]);

vi.mock('../getCaptions', () => ({ default: async () => captions.current }));
vi.mock('../../hooks/useUILanguage', () => ({ getCurrentUILanguage: async () => ({ code: 'en' }) }));
vi.mock('../i18n', () => ({ getTranslation: (key: string) => key }));
vi.mock('./model-factory', () => ({
    generateChatCompletion: async (_provider: string, _config: unknown, messages: { role: string; content: string }[]) => {
        sent.push(messages.map((m) => ({ ...m })));
        if (messages[messages.length - 1].content === 'fail') throw new Error('boom');
        return `answer ${sent.length}`;
    },
}));

const { UnifiedAIService } = await import('./UnifiedAIService');

const ask = (service: InstanceType<typeof UnifiedAIService>, prompt: string) =>
    service.generateResponse({ prompt, mode: 'ask', useContext: true, date: dayjs() });

describe('UnifiedAIService with meeting context', () => {
    let service: InstanceType<typeof UnifiedAIService>;

    beforeEach(() => {
        sent.length = 0;
        captions.current = [{ talkContent: 'first line' }];
        service = new UnifiedAIService('openai', { apiKey: 'test', model: 'test' } as never);
        service.init();
    });

    it('reads the captions again for every question, keeping the earlier questions', async () => {
        await ask(service, 'q1');
        captions.current = [{ talkContent: 'first line' }, { talkContent: 'said later' }];
        await ask(service, 'q2');

        const second = sent[1];
        expect(second[1].content).toContain('said later');
        expect(second.slice(3).map((m) => m.content)).toEqual(['q1', 'answer 1', 'q2']);
    });

    it('does not resend a question that failed', async () => {
        await expect(ask(service, 'fail')).rejects.toThrow('boom');
        await ask(service, 'q2');
        expect(sent[1].slice(3).map((m) => m.content)).toEqual(['q2']);
    });

    it('starts over after the conversation is cleared', async () => {
        await ask(service, 'q1');
        service.clearConversation('ask');
        await ask(service, 'q2');
        expect(sent[1].slice(3).map((m) => m.content)).toEqual(['q2']);
    });
});
