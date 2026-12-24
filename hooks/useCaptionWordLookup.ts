import { useCallback, useEffect, useRef, useState } from 'react';
import { getCaptionsContainer } from '~utils/meet-captions/container';
import { getCurrentTranslationProvider } from '~hooks/useTranslationProvider';
import type { TranslateFailureReason } from '~utils/translation-center';
import { TranslationError, cleanWord, requestTranslation } from '~utils/translation-client';
import { CAPTION_WORD_POPOVER_ID, wordAtPoint, type WordHit } from '~utils/word-lookup';
import { toggleVocabWord } from '~utils/vocab';
import { lookupPhonetic } from '~utils/phonetic';

export interface WordLookup {
    word: string;
    /** Viewport box of the clicked word; the popover is placed relative to it. */
    rect: WordHit['rect'];
    status: 'loading' | 'done' | 'error';
    translation: string;
    /** Why there is no translation. */
    failure?: TranslateFailureReason;
    /** How many times the word has now been looked up (1 the first time). */
    count: number;
    /** False when this click took a saved (highlighted) word out of the vocabulary. */
    saved: boolean;
    /** The caption line the word was in. */
    sentence: string;
    /** Phonetic transcription, once it arrives; '' or absent when there is none (or the setting is off). */
    phonetic?: string;
}

/**
 * Click a word in Meet's native captions to translate it. Looking a word up also saves it, with the
 * caption line it was heard in: not knowing a word well enough to look it up is what makes it worth keeping.
 * Clicking a word that is already saved (highlighted) still translates it, but takes it out again.
 *
 * Meet re-renders caption text constantly, so nothing here keeps an element: the word is read from
 * the click point and the result is anchored to that point. Only plain left clicks count; a click
 * that ends a text selection or carries a modifier is the user copying or doing something else.
 */
export const useCaptionWordLookup = (enabled: boolean) => {
    const [lookup, setLookup] = useState<WordLookup | null>(null);
    const cache = useRef(new Map<string, string>());
    const latest = useRef(0);

    const dismiss = useCallback(() => {
        latest.current++;
        setLookup(null);
    }, []);

    useEffect(() => {
        if (!enabled) {
            dismiss();
            return;
        }

        const onClick = async (event: MouseEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target || target.closest(`#${CAPTION_WORD_POPOVER_ID}`)) return;

            const captions = getCaptionsContainer();
            if (!captions?.contains(target)) {
                dismiss();
                return;
            }

            const isPlainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
            if (!isPlainClick || window.getSelection()?.toString()) return;

            const hit = wordAtPoint(captions, event.clientX, event.clientY);
            if (!hit) {
                dismiss();
                return;
            }

            const { word, rect, context } = hit;
            const request = ++latest.current;

            // The transcription comes on its own time and never holds the translation back: whichever
            // arrives first, the card ends up with both.
            let phonetic: string | undefined;
            const show = (next: WordLookup) => setLookup({ ...next, phonetic });
            void lookupPhonetic(word).then((found) => {
                phonetic = found || undefined;
                if (found && request === latest.current) setLookup((prev) => (prev?.word === word ? { ...prev, phonetic: found } : prev));
            });

            const key = `${await getCurrentTranslationProvider()}:${word.toLowerCase()}`;
            if (request !== latest.current) return;

            const save = async (translation: string) => {
                const { saved, entry } = await toggleVocabWord({ word, translation, sentence: context, meetingName: document.title });
                return { saved, count: entry?.count ?? 1 };
            };

            const cached = cache.current.get(key);
            if (cached !== undefined) {
                const result = await save(cached);
                if (request === latest.current) show({ word, rect, status: 'done', translation: cached, sentence: context, ...result });
                return;
            }

            show({ word, rect, status: 'loading', translation: '', count: 1, saved: true, sentence: context });
            try {
                const translation = await requestTranslation(cleanWord(word), context);
                cache.current.set(key, translation);
                const result = await save(translation);
                if (request === latest.current) show({ word, rect, status: 'done', translation, sentence: context, ...result });
            } catch (error) {
                // The lookup still counts: the user did not know the word, whether or not a translation came back.
                const result = await save('');
                if (request === latest.current) show({ word, rect, status: 'error', failure: error instanceof TranslationError ? error.reason : undefined, translation: '', sentence: context, ...result, count: 1 });
            }
        };

        document.addEventListener('click', onClick, true);
        return () => document.removeEventListener('click', onClick, true);
    }, [enabled, dismiss]);

    return { lookup, dismiss };
};
