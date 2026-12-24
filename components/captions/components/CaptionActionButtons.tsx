import React, { useEffect, useState } from 'react';
import Button from 'antd/es/button';
import TranslationOutlined from '@ant-design/icons/es/icons/TranslationOutlined';
import CheckCircleOutlined from '@ant-design/icons/es/icons/CheckCircleOutlined';
import CodeOutlined from '@ant-design/icons/es/icons/CodeOutlined';
import { Actions } from '~components/captions/types';
import useI18n from '../../../utils/i18n';
import { getConfigValue, onConfigChanged } from '~utils/appConfig';

interface CaptionActionButtonsProps {
    onTranslate: () => void;
    onAskAI: (action: Actions) => void;
    isTranslating: boolean;
}

interface CaptionButtonsVisibility {
    translate: boolean;
    polish: boolean;
    analysis: boolean;
}

const CaptionActionButtons: React.FC<CaptionActionButtonsProps> = ({
    onTranslate,
    onAskAI,
    isTranslating
}) => {
    const { t } = useI18n();
    const [buttonsVisibility, setButtonsVisibility] = useState<CaptionButtonsVisibility>({
        translate: true,
        polish: true,
        analysis: true
    });

    // 加载按钮可见性设置
    useEffect(() => {
        getConfigValue('captionButtonsVisibility').then((v) => {
            if (v) setButtonsVisibility(v);
        });

        const unsubscribe = onConfigChanged((changes) => {
            if (changes.captionButtonsVisibility) {
                setButtonsVisibility((changes.captionButtonsVisibility as { value: CaptionButtonsVisibility }).value);
            }
        });
        return unsubscribe;
    }, []);

    const getActionText = (action: Actions): string => {
        const actionMap = {
            [Actions.TRANSLATE]: t('translate'),
            [Actions.EXPLAIN]: t('explain'),
            [Actions.POLISH]: t('polish'),
            [Actions.ANALYSIS]: t('analysis'),
            [Actions.ASK]: t('ask'),
            [Actions.DEFAULT]: ''
        };
        return actionMap[action] || action;
    };

    return (
        <div className="caption-tools">
            {buttonsVisibility.translate && (
                <Button
                    size={'small'}
                    icon={<TranslationOutlined />}
                    onClick={onTranslate}
                    loading={isTranslating}
                >
                    {getActionText(Actions.TRANSLATE)}
                </Button>
            )}

            {buttonsVisibility.polish && (
                <Button
                    size={'small'}
                    icon={<CheckCircleOutlined />}
                    onClick={() => onAskAI(Actions.POLISH)}
                >
                    {getActionText(Actions.POLISH)}
                </Button>
            )}

            {buttonsVisibility.analysis && (
                <Button
                    size={'small'}
                    icon={<CodeOutlined />}
                    onClick={() => onAskAI(Actions.ANALYSIS)}
                >
                    {getActionText(Actions.ANALYSIS)}
                </Button>
            )}
        </div>
    );
};

export default CaptionActionButtons; 