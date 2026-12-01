import { describe, expect, it } from 'vitest';
import { pickPhonetic } from './phonetic';

describe('pickPhonetic', () => {
    it('takes the entry transcription', () => {
        expect(pickPhonetic([{ phonetic: '/dɪˈsɛnt/', phonetics: [{ text: '/other/' }] }])).toBe('/dɪˈsɛnt/');
    });

    it('falls back to the first listed transcription, across entries', () => {
        expect(pickPhonetic([{ phonetics: [{ audio: 'x.mp3' }] }, { phonetics: [{ text: '' }, { text: '/ʃɪp/' }] }])).toBe('/ʃɪp/');
    });

    it('adds slashes when the dictionary left them out', () => {
        expect(pickPhonetic([{ phonetic: 'ˈbʌdʒɪt' }])).toBe('/ˈbʌdʒɪt/');
    });

    it('gives nothing for an answer without one, or a "not found" answer', () => {
        expect(pickPhonetic([{ phonetics: [] }])).toBe('');
        expect(pickPhonetic({ title: 'No Definitions Found' })).toBe('');
    });
});
