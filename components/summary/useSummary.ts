import { useState, useEffect } from 'react';
import message from 'antd/es/message';
import { useI18n } from '../../utils/i18n';
import { AINotConfiguredError, getActiveService } from '~utils/ai/active-service';
import { askAboutMeeting, clearMeetingChat } from '~utils/ai/meeting-chat';
import { showAISetupDialog } from '~utils/ai-setup-dialog';
import { providerRegistry } from '../../utils/ai/provider-registry';
import { useDateContext } from '../../contexts/DateContext';
import type { CardItemType } from './SummaryCard';
import useConfigField from '~hooks/useConfigField';
import { setConfigValue } from '~utils/appConfig';
import { hasUsableAIProvider } from '~utils/getAI';
import { OptionsRoute } from '~utils/options-routes';
import {
  LOCAL_MODEL_FAILURE_KEY,
  LOCAL_MODEL_PROVIDER_ID,
  LocalModelError,
  askLocalModel,
  clearLocalModelConversation,
  prepareLocalModel,
  releaseLocalModel,
} from '~utils/ai/local-language-model';

/** `onSuccess` runs each time an answer comes back without an error; it must be stable (useCallback). */
export const useSummary = (onSuccess?: () => void) => {
  const { t } = useI18n();
  const [requesting, setRequesting] = useState(false);
  const [cardData, setCardData] = useState<CardItemType[]>([]);
  const { selectedDate } = useDateContext();
  const [messageApi, contextHolder] = message.useMessage();
  // Answer with Chrome's built-in model instead of the AI provider: only while its Labs switch is on.
  const [localModelLab] = useConfigField('labLocalModelEnabled', false);
  const [localModelChosen, setLocalModelEnabled] = useConfigField('summaryLocalModelEnabled', false);
  const localModelEnabled = localModelLab && localModelChosen;
  /** A question asked with no way to answer it; the answer-mode dialog is open while it is set. */
  const [unansweredQuestion, setUnansweredQuestion] = useState<string | null>(null);

  // Load the built-in model as soon as it is picked, so the first question does not wait for it.
  useEffect(() => {
    if (!localModelEnabled) return;
    void prepareLocalModel();
    return releaseLocalModel;
  }, [localModelEnabled]);

  // Another day is another conversation
  useEffect(() => {
    clearMeetingChat();
    clearLocalModelConversation();
    setCardData([]);
  }, [selectedDate]);

  // 处理数据请求
  useEffect(() => {
    cardData.forEach((item, index) => {
      if (item.fetchComplete) {
        return;
      }

      const newCardData = [...cardData];
      setRequesting(true);

      const answer = item.providerId === LOCAL_MODEL_PROVIDER_ID
        ? askLocalModel(item.question, selectedDate)
        : askAboutMeeting(item.question, selectedDate);

      answer
        .then((res) => {
          newCardData[index].answer = res;
          newCardData[index].fetchComplete = true;
          newCardData[index].error = undefined;
          onSuccess?.();
        })
        .catch((err) => {
          console.warn('err', err);
          newCardData[index].fetchComplete = true;

          // The built-in model says what to do on the card itself, so it needs no extra message.
          if (err instanceof LocalModelError) {
            newCardData[index].error = t(LOCAL_MODEL_FAILURE_KEY[err.reason]);
            return;
          }
          if (err instanceof AINotConfiguredError) {
            newCardData[index].error = t('ai_service_not_configured_message');
            void showAISetupDialog();
            return;
          }
          const errorMessage = err instanceof Error ? err.message : String(err);
          newCardData[index].error = errorMessage;
          messageApi.error(errorMessage);
        })
        .finally(() => {
          setRequesting(false);
          setCardData(newCardData);
        });
    });
  }, [cardData, messageApi, onSuccess, t, selectedDate]);

  // 添加新问题
  const askBuiltInModel = (question: string) => {
    setCardData((cards) => [...cards, {
      question,
      answer: '',
      fetchComplete: false,
      createdAt: Date.now(),
      providerId: LOCAL_MODEL_PROVIDER_ID,
      providerName: t('summary_local_model'),
    }]);
  };

  const handleQuestion = async (question = t('summary_question')) => {
    if (localModelEnabled) {
      askBuiltInModel(question);
      return;
    }
    // No API key and no built-in model: let the user pick a way to answer instead of failing.
    if (!(await hasUsableAIProvider())) {
      setUnansweredQuestion(question);
      return;
    }

    const service = await getActiveService();
    const provider = providerRegistry.getById(service.aiName);

    setCardData((cards) => [...cards, {
      question,
      answer: '',
      fetchComplete: false,
      createdAt: Date.now(),
      providerId: service.aiName,
      providerName: provider?.name || service.aiName,
      providerIcon: provider?.icon || '🤖',
      modelName: service.modelName || provider?.defaultModel || ''
    }]);
  };

  // 重试指定索引的问题
  const handleRetry = (index: number) => {
    setCardData(prev => {
      const newData = [...prev];
      newData[index] = { ...newData[index], fetchComplete: false, error: undefined, answer: '' };
      return newData;
    });
  };

  return {
    cardData,
    requesting,
    handleQuestion,
    handleRetry,
    localModelAvailable: localModelLab,
    unansweredQuestion,
    closeAnswerMode: () => setUnansweredQuestion(null),
    configureApiKey: () => {
      setUnansweredQuestion(null);
      chrome.runtime.sendMessage({ action: 'openOptionsPage', route: OptionsRoute.AI_TRANSLATION });
    },
    /** Turns the built-in model on; answers the question when the model is here, else opens Labs to download it. */
    chooseBuiltInModel: async (ready: boolean) => {
      const question = unansweredQuestion;
      setUnansweredQuestion(null);
      await setConfigValue('labLocalModelEnabled', true);
      await setConfigValue('summaryLocalModelEnabled', true);
      if (ready && question) askBuiltInModel(question);
      else chrome.runtime.sendMessage({ action: 'openOptionsPage', route: OptionsRoute.LABS });
    },
    localModelEnabled,
    setLocalModelEnabled,
    contextHolder
  };
}; 