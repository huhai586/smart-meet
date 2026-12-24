import React from 'react';
import CaptionActionButtons from './CaptionActionButtons';
import type { CaptionAIAction } from '~utils/askAI';

interface CaptionHeaderProps {
    activeSpeaker: string;
    /** The pointer or the keyboard focus is in the row: show its buttons. */
    active: boolean;
    onTranslate: () => void;
    onAskAI: (action: CaptionAIAction) => void;
    isTranslating: boolean;
}

const CaptionHeader: React.FC<CaptionHeaderProps> = ({
    activeSpeaker,
    active,
    onTranslate,
    onAskAI,
    isTranslating
}) => {
    return (
        <div className="caption-header">
            <div className={'caption-speaker'}>
                {activeSpeaker}
            </div>
            <CaptionActionButtons
                active={active}
                onTranslate={onTranslate}
                onAskAI={onAskAI}
                isTranslating={isTranslating}
            />
        </div>
    );
};

export default CaptionHeader; 