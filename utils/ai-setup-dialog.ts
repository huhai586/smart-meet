import Modal from 'antd/es/modal';
import { getCurrentUILanguage } from '../hooks/useUILanguage';
import { getTranslation } from './i18n';
import { OptionsRoute } from './options-routes';

let open = false;

/** Says that no AI service is set up and leads to its settings. One dialog at a time. */
export const showAISetupDialog = async (): Promise<void> => {
  if (open) return;
  open = true;
  const { code } = await getCurrentUILanguage();
  Modal.confirm({
    title: getTranslation('ai_service_configuration_required', code),
    content: getTranslation('ai_service_not_configured_message', code),
    okText: getTranslation('go_to_options', code),
    cancelText: getTranslation('cancel', code),
    onOk: () => {
      chrome.runtime.sendMessage({ action: 'openOptionsPage', route: OptionsRoute.AI_TRANSLATION });
    },
    afterClose: () => {
      open = false;
    },
  });
};
