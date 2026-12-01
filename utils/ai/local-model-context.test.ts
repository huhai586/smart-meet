import { describe, expect, it } from 'vitest';
import { latestPart, transcriptText } from './local-model-context';

describe('transcriptText', () => {
    it('writes one caption per line, with its speaker, and leaves out empty ones', () => {
        const captions = [
            { activeSpeaker: 'Alice', talkContent: ' We ship 7.6.2 on Friday. ' },
            { activeSpeaker: 'Bob', talkContent: '   ' },
            { activeSpeaker: '', talkContent: 'Sounds good.' },
        ];
        expect(transcriptText(captions)).toBe('Alice: We ship 7.6.2 on Friday.\n?: Sounds good.');
    });
});

describe('latestPart', () => {
    const text = 'A: one\nB: two\nC: three';

    it('keeps a text that fits', () => {
        expect(latestPart(text, 100)).toBe(text);
    });

    it('keeps the latest lines, never half a line', () => {
        expect(latestPart(text, 12)).toBe('C: three');
        expect(latestPart(text, 16)).toBe('B: two\nC: three');
    });

    it('gives nothing when not even the last line fits', () => {
        expect(latestPart(text, 5)).toBe('');
        expect(latestPart(text, 0)).toBe('');
    });
});
