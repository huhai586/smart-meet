import { useCallback } from 'react';
import { translateText, translateWord } from '../../../utils/unified-translation';
import { toggleVocabWord } from '../../../utils/vocab';
import { lookupPhonetic } from '../../../utils/phonetic';
import messageManager from '../../../utils/message-manager';

const hasSelection = (): boolean => !!window.getSelection()?.toString().trim();

/** Shows the translation, not the original text; or what went wrong. */
const showTranslation = async (translate: () => Promise<string>): Promise<void> => {
    try {
        messageManager.success(await translate());
    } catch (err) {
        messageManager.error((err as Error).message);
    }
};

/** The word of the element that was clicked: its own, or that of the word element around it. */
const clickedWord = (target: HTMLElement): string =>
    target.closest('.clickable-word')?.getAttribute('data-word') ?? '';

/**
 * Looking a word up saves it with the caption line it was heard in; looking up a saved (highlighted) word
 * translates it the same way but takes it out of the vocabulary.
 */
const lookUpWord = async (word: string, sentence: string, meetingName?: string): Promise<string> => {
    let translation = '';
    try {
        // The transcription is looked up alongside; it is '' when the setting is off
        const [translated, phonetic] = await Promise.all([
            translateWord(word, { silent: true, context: sentence }),
            lookupPhonetic(word),
        ]);
        translation = translated;
        return phonetic ? `${phonetic}  ${translation}` : translation;
    } finally {
        // The lookup counts even when no translation came back
        void toggleVocabWord({ word, translation, sentence, meetingName });
    }
};

export const useTranslation = () => {
    /** @param wordOverride - the word, when the caller already resolved it (a caption that is still plain text) */
    const handleWordClick = useCallback(async (
        event: React.MouseEvent,
        sentence: string,
        wordOverride?: string,
        meetingName?: string
    ) => {
        event.preventDefault();
        event.stopPropagation();
        if (hasSelection()) return; // handleTextSelection translates it

        const word = (wordOverride ?? clickedWord(event.target as HTMLElement)).trim();
        await showTranslation(() => (word ? lookUpWord(word, sentence, meetingName) : translateText(sentence, { silent: true })));
    }, []);

    const handleTextSelection = useCallback(async () => {
        const selectedText = window.getSelection()?.toString().trim();
        if (selectedText) await showTranslation(() => translateText(selectedText, { silent: true }));
    }, []);

    const handleManualTranslation = useCallback(async (content: string): Promise<string> => {
        try {
            return await translateText(content, { silent: true });
        } catch (err) {
            messageManager.error((err as Error).message);
            throw err;
        }
    }, []);

    return {
        handleWordClick,
        handleTextSelection,
        handleManualTranslation
    };
};
