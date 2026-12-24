import { useState, useEffect } from 'react';
import message from 'antd/es/message';
import { useI18n } from '../../utils/i18n';
import getAiSummary from '../../utils/get-ai-summary';
import aiServiceManager from '../../utils/ai';
import { providerRegistry } from '../../utils/ai/provider-registry';
import { Actions } from '~components/captions/types';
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

/** `onSuccess` runs each time an answer comes back without an error. */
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

  // 处理日期变化
  useEffect(() => {
    try {
      console.log('[useSummary] Clearing AI conversation due to date change');

      // 获取当前 AI 服务
      const currentService = aiServiceManager.getCurrentService();
      if (currentService) {
        console.log(`[useSummary] Using service: ${aiServiceManager.getCurrentServiceType()}`);

        // 如果服务支持清除对话，则清除对话
        if (typeof currentService.clearConversation === 'function') {
          currentService.clearConversation(Actions.ASK);
        } else {
          console.log('[useSummary] Current service does not support clearConversation');
        }
      } else {
        console.warn('[useSummary] No active AI service found');
      }

      clearLocalModelConversation();

      // 清空当前显示的卡片数据
      setCardData([]);
    } catch (error) {
      console.error('[useSummary] Error clearing AI conversation:', error);
      messageApi.error({
        content: t('error_clearing_conversation') || 'Error clearing conversation',
        duration: 3,
      });
    }
  }, [selectedDate, messageApi, t]);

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
        : getAiSummary(item.question, selectedDate);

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

          // getAiSummary内部使用askAI，AI服务错误已经在askAI中处理
          // 这里只处理其他类型的错误
          // The built-in model says what to do on the card itself, so it needs no extra message.
          if (err instanceof LocalModelError) {
            newCardData[index].error = t(LOCAL_MODEL_FAILURE_KEY[err.reason]);
            return;
          }
          const errorMessage = typeof err === 'string' ? err : (err?.message || 'Unknown error occurred');
          newCardData[index].error = errorMessage;

          // 只有非AI服务错误才显示错误消息（AI服务错误已经在askAI中处理）
          if (!errorMessage.toLowerCase().includes('ai service')) {
            messageApi.open({
              type: 'error',
              content: errorMessage,
            });
          }
        })
        .finally(() => {
          setRequesting(false);
          setCardData(newCardData);
        });
    });
  }, [cardData, messageApi, t, selectedDate]);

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

    const serviceType = aiServiceManager.getCurrentServiceType();
    const provider = providerRegistry.getById(serviceType);

    const newCardData = [...cardData, {
      question,
      answer: '',
      fetchComplete: false,
      createdAt: Date.now(),
      providerId: serviceType || '',
      providerName: provider?.name || serviceType || 'AI',
      providerIcon: provider?.icon || '🤖',
      modelName: provider?.defaultModel || ''
    }];
    setCardData(newCardData);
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