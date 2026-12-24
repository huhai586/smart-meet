import React, { useEffect, useState } from 'react';
import Modal from 'antd/es/modal';
import CheckCircleFilled from '@ant-design/icons/es/icons/CheckCircleFilled';
import CheckOutlined from '@ant-design/icons/es/icons/CheckOutlined';
import InfoCircleOutlined from '@ant-design/icons/es/icons/InfoCircleOutlined';
import KeyOutlined from '@ant-design/icons/es/icons/KeyOutlined';
import LaptopOutlined from '@ant-design/icons/es/icons/LaptopOutlined';
import MinusOutlined from '@ant-design/icons/es/icons/MinusOutlined';
import { useI18n } from '../../utils/i18n';
import { localModelState, type LocalModelState } from '../../utils/ai/local-language-model';

interface AnswerModeDialogProps {
  /** The question that could not be answered; the dialog is open while it is set. */
  question: string | null;
  onCancel: () => void;
  onConfigureKey: () => void;
  /** `ready`: the model is on this device, so the question can be answered right away. */
  onUseLocalModel: (ready: boolean) => void;
}

const Point: React.FC<{ pro: boolean; text: string }> = ({ pro, text }) => (
  <li className={`answer-mode__point ${pro ? 'is-pro' : 'is-con'}`}>
    {pro ? <CheckOutlined aria-hidden /> : <MinusOutlined aria-hidden />}
    <span>{text}</span>
  </li>
);

/**
 * Shown when a question is asked with no usable AI provider and without the built-in model: the two
 * ways to get an answer, side by side with what each costs. The built-in model is only offered where
 * this browser and device can run it.
 */
const AnswerModeDialog: React.FC<AnswerModeDialogProps> = ({ question, onCancel, onConfigureKey, onUseLocalModel }) => {
  const { t } = useI18n();
  const [state, setState] = useState<LocalModelState | null>(null);

  useEffect(() => {
    if (question !== null) localModelState().then(setState);
  }, [question]);

  const localPossible = state !== null && state !== 'unsupported' && state !== 'unavailable';
  const ready = state === 'available';

  return (
    <Modal
      open={question !== null && state !== null}
      onCancel={onCancel}
      footer={null}
      width={360}
      centered
      className="answer-mode"
      title={localPossible ? t('summary_mode_title') : t('summary_mode_key_only_title')}
    >
      <p className="answer-mode__desc">{localPossible ? t('summary_mode_desc') : t('summary_mode_key_only_desc')}</p>
      <div className="answer-mode__question">{question}</div>

      <section className="answer-mode__option">
        <div className="answer-mode__head">
          <KeyOutlined className="answer-mode__icon" aria-hidden />
          <span className="answer-mode__name">{t('summary_mode_key_title')}</span>
          {localPossible && <span className="answer-mode__badge is-better">{t('summary_mode_key_badge')}</span>}
        </div>
        <ul className="answer-mode__points">
          {localPossible ? (
            <>
              <Point pro text={t('summary_mode_key_pro_quality')} />
              <Point pro text={t('summary_mode_key_pro_languages')} />
              <Point pro={false} text={t('summary_mode_key_con_cost')} />
              <Point pro={false} text={t('summary_mode_key_con_privacy')} />
            </>
          ) : (
            <>
              <Point pro text={t('summary_mode_key_pro_providers')} />
              <Point pro={false} text={t('summary_mode_key_con_cost')} />
            </>
          )}
        </ul>
        <button type="button" className={`answer-mode__action${localPossible ? '' : ' is-primary'}`} onClick={onConfigureKey}>
          {t('summary_mode_key_action')}
        </button>
      </section>

      {localPossible && (
        <section className="answer-mode__option is-recommended">
          <div className="answer-mode__head">
            <LaptopOutlined className="answer-mode__icon" aria-hidden />
            <span className="answer-mode__name">{t('summary_local_model')}</span>
            <span className="answer-mode__badge is-experimental">{t('labs_experimental_badge')}</span>
          </div>
          <ul className="answer-mode__points">
            <Point pro text={t('summary_mode_local_pro_free')} />
            <Point pro text={t('summary_mode_local_pro_private')} />
            <Point pro={false} text={t('summary_mode_local_con_quality')} />
            <Point pro={false} text={t('summary_mode_local_con_languages')} />
          </ul>
          <div className={`answer-mode__status${ready ? ' is-ready' : ''}`}>
            {ready ? <CheckCircleFilled aria-hidden /> : <InfoCircleOutlined aria-hidden />}
            {ready
              ? t('summary_mode_local_ready')
              : state === 'downloading' ? t('labs_local_model_chrome_downloading') : t('summary_mode_local_needs_download')}
          </div>
          <button type="button" className="answer-mode__action is-primary" onClick={() => onUseLocalModel(ready)}>
            {ready ? t('summary_mode_local_action') : t('summary_mode_local_download_action')}
          </button>
        </section>
      )}

      <button type="button" className="answer-mode__cancel" onClick={onCancel}>{t('cancel')}</button>
    </Modal>
  );
};

export default AnswerModeDialog;
