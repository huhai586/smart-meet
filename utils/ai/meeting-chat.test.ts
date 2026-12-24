// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import dayjs from 'dayjs';

const captions = vi.hoisted(() => ({ current: [] as { talkContent: string }[] }));
const sent = vi.hoisted(() => [] as { role: string; content: string }[][]);

vi.mock('../getCaptions', () => ({ default: async () => captions.current }));
vi.mock('../../hooks/useUILanguage', () => ({ getCurrentUILanguage: async () => ({ code: 'en' }) }));
vi.mock('../i18n', () => ({ getTranslation: (key: string) => key }));
vi.mock('./active-service', () => ({
    askActiveService: async (messages: { role: string; content: string }[]) => {
        sent.push(messages.map((m) => ({ ...m })));
        if (messages[messages.length - 1].content === 'fail') throw new Error('boom');
        return `answer ${sent.length}`;
    },
}));

const { askAboutMeeting, clearMeetingChat } = await import('./meeting-chat');

const ask = (question: string) => askAboutMeeting(question, dayjs());

describe('askAboutMeeting', () => {
    beforeEach(() => {
        sent.length = 0;
        captions.current = [{ talkContent: 'first line' }];
        clearMeetingChat();
    });

    it('reads the captions again for every question, keeping the earlier questions', async () => {
        await ask('q1');
        captions.current = [{ talkContent: 'first line' }, { talkContent: 'said later' }];
        await ask('q2');

        const second = sent[1];
        expect(second[1].content).toContain('said later');
        expect(second.slice(3).map((m) => m.content)).toEqual(['q1', 'answer 1', 'q2']);
    });

    it('does not resend a question that failed', async () => {
        await expect(ask('fail')).rejects.toThrow('boom');
        await ask('q2');
        expect(sent[1].slice(3).map((m) => m.content)).toEqual(['q2']);
    });

    it('starts over after the conversation is cleared', async () => {
        await ask('q1');
        clearMeetingChat();
        await ask('q2');
        expect(sent[1].slice(3).map((m) => m.content)).toEqual(['q2']);
    });
});
