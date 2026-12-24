import React, { useEffect, useState, memo, useRef, useCallback } from "react";
import type { Transcript } from "../../hooks/useTranscripts";
import { useAutoTranslateContent } from "../../hooks/useAutoTranslateContent";
import { useTranslation, useAIInteraction, useLanguageDetection } from "./hooks";
import { CaptionHeader, AutoTranslationSection, CaptionTimestamp, AIAnswerSection } from "./components";
import { CaptionTextRenderer } from "./components/CaptionTextRenderer";
import type { CaptionAIAction } from '~utils/askAI';
import { scrollElementIntoView } from "~components/captions/utils/scrollUtils"
import { getWordAtPoint } from "~components/captions/utils/wordAtPoint";

const getSpeakerInitial = (name: string) => (name || '?').charAt(0).toUpperCase();

type CaptionProps = {
    data: Transcript;
    disableAutoScroll: () => void;
    color: string;
    /** Read once for the whole list: a row that loaded them itself would be drawn again once they arrive. */
    domainKeyWords: string[];
    specificWords: string[];
    savedWords: Set<string>;
};

// Main component extracted to external to avoid recreating internal functions on each re-render
const Caption = memo((props: CaptionProps) => {
    const { data, disableAutoScroll, color, domainKeyWords, specificWords, savedWords } = props;
    const [isTranslating, setIsTranslating] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const captionRef = useRef<HTMLDivElement>(null);
    
    // Custom hooks
    const { autoTranslatedContent, cleanup } = useAutoTranslateContent(data.talkContent, data.timestamp);
    
    // Translation functionality
    const { handleWordClick, handleTextSelection, handleManualTranslation } = useTranslation();

    // AI interaction
    const { aiData, hasAiData, handleAskAI, addTranslationToAIData, lastActionType } = useAIInteraction();
    
    // Language detection
    const isRTL = useLanguageDetection(data.talkContent);
    const isAutoTranslateLanguageRTL = useLanguageDetection(autoTranslatedContent || '');

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            cleanup();
        };
    }, [cleanup]);

  useEffect(() => {
    if(!captionRef.current || aiData.length === 0) {
        return;
    }
      setTimeout(() => {
        scrollElementIntoView(captionRef.current)
      }, 1000);
    }, [aiData, captionRef])

    // Handle translation with loading state
    const handleTranslate = async () => {
        try {
            disableAutoScroll(); // Disable auto scroll when user clicks translate
            setIsTranslating(true);
            const translatedText = await handleManualTranslation(data.talkContent);
            addTranslationToAIData(translatedText);
        } catch (error) {
            console.error('Translation error:', error);
        } finally {
            setIsTranslating(false);
        }
    };

    // Handle AI requests
    const onAskAI = (action: CaptionAIAction) => {
        disableAutoScroll(); // Disable auto scroll when user clicks AI actions
        handleAskAI(action, data.talkContent);
    };

    // Handle word/text clicks - only respond to clickable-word elements
    const onWordClick = (event: React.MouseEvent) => {
        const target = event.target as HTMLElement;
        
        // Only process if clicked on or inside a clickable-word element
        const clickableWord = target.closest('.clickable-word');
        if (!clickableWord) {
            // A caption that is still plain text has no word elements: resolve the word from the point.
            const word = target.closest('.caption-text') ? getWordAtPoint(event.clientX, event.clientY) : '';
            if (word) handleWordClick(event, data.talkContent, word, data.meetingName);
            return;
        }
        
        handleWordClick(event, data.talkContent, undefined, data.meetingName);
    };

    // Handle sentence translation from hover - use same message style as word click
    const handleSentenceTranslation = useCallback(async (sentence: string): Promise<void> => {
        const messageManager = (await import('../../utils/message-manager')).default;
        const { translateText } = await import('../../utils/unified-translation');
        
        try {
            disableAutoScroll();
            
            const translatedText = await translateText(sentence, { silent: true });
            
            // Show only the translation result, not the original text
            messageManager.success(translatedText, 5);
            
        } catch (error) {
            console.error('Sentence translation error:', error);
            const errorMessage = typeof error === 'string' ? error : 
                               (error as any)?.message || 'Translation failed';
            messageManager.error(errorMessage, 5);
        }
    }, [disableAutoScroll]);

    const onBlur = (event: React.FocusEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsFocused(false);
    };

    return (
        <div
            className={'caption-container'}
            ref={captionRef}
            role="group"
            tabIndex={0} // its buttons only exist while it is in use, so the keyboard has to reach the row first
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onFocus={() => setIsFocused(true)}
            onBlur={onBlur}
        >
            <div
                className="caption-avatar"
                style={{ background: color }}
            >
                {getSpeakerInitial(data.activeSpeaker || '')}
            </div>
            <div className="caption-body">
                <section>
                    <div className={'caption-text-container'}>
                        <CaptionHeader
                            activeSpeaker={data.activeSpeaker}
                            active={isHovered || isFocused}
                            onTranslate={handleTranslate}
                            onAskAI={onAskAI}
                            isTranslating={isTranslating}
                        />
                        
                        <div onClick={onWordClick} onMouseUp={handleTextSelection}>
                            <CaptionTextRenderer
                                content={data.talkContent}
                                domainKeyWords={domainKeyWords}
                                specificWords={specificWords}
                                savedWords={savedWords}
                                isRTL={isRTL}
                                onTranslateSentence={handleSentenceTranslation}
                            />
                        </div>
                        
                        <AutoTranslationSection
                            autoTranslatedContent={autoTranslatedContent}
                            isRTL={isAutoTranslateLanguageRTL}
                        />
                        
                        <CaptionTimestamp timestamp={data.timestamp} />
                    </div>
                </section>
                
                <AIAnswerSection
                    aiData={aiData}
                    hasAiData={hasAiData}
                    lastActionType={lastActionType}
                />
            </div>
        </div>
    );
}, (prevProps, nextProps) => {
    const propsEqual =
        prevProps.data.session === nextProps.data.session &&
        prevProps.data.timestamp === nextProps.data.timestamp &&
        prevProps.data.talkContent === nextProps.data.talkContent &&
        prevProps.domainKeyWords === nextProps.domainKeyWords &&
        prevProps.specificWords === nextProps.specificWords &&
        prevProps.savedWords === nextProps.savedWords;

    return propsEqual;
});

Caption.displayName = 'Caption';

export default Caption;
