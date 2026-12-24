import { useRef } from 'react';
import { detectLanguage, isRTLLanguage } from '../../../utils/language-detector';

/** Whether the text reads right to left, decided once by its first content; null while there is none. */
export const useLanguageDetection = (content: string): boolean | null => {
    const isRTL = useRef<boolean | null>(null);
    // While rendering, not in an effect: that would draw every caption a second time
    if (isRTL.current === null && content) isRTL.current = isRTLLanguage(detectLanguage(content));
    return isRTL.current;
};
