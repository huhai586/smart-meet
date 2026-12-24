import React, { useRef } from 'react';
import Button from 'antd/es/button';
import Switch from 'antd/es/switch';
import CheckCircleFilled from '@ant-design/icons/es/icons/CheckCircleFilled';
import ExperimentOutlined from '@ant-design/icons/es/icons/ExperimentOutlined';
import InfoCircleOutlined from '@ant-design/icons/es/icons/InfoCircleOutlined';
import LoadingOutlined from '@ant-design/icons/es/icons/LoadingOutlined';
import styled from 'styled-components';
import { useI18n } from '~/utils/i18n';
import useConfigField from '~hooks/useConfigField';
import useLocalModelDownload from '~hooks/useLocalModelDownload';
import messageManager from '~utils/message-manager';
import PageShell from '~components/options/PageShell';
import { OptionsRoute } from '~utils/options-routes';

/* ── Styled Components ── */
const SettingGroup = styled.div`
  background: var(--opt-bg-card);
  border-radius: 12px;
  border: 0.5px solid var(--opt-border-subtle);
  overflow: hidden;
  margin-bottom: 8px;
`;

const SettingRow = styled.div<{ $last?: boolean }>`
  display: flex;
  align-items: center;
  padding: 12px 16px;
  gap: 12px;
  background: var(--opt-bg-card);
  border-bottom: ${({ $last }) => ($last ? 'none' : '0.5px solid var(--opt-border-divider)')};
`;

const IconSquircle = styled.div`
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #FF2D55;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #fff;
  font-size: 15px;
`;

const RowContent = styled.div`
  flex: 1;
  min-width: 0;
`;

const RowTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 400;
  color: var(--opt-text-primary);
  line-height: 1.3;
`;

const RowSubtitle = styled.div`
  font-size: 12px;
  color: var(--opt-text-secondary);
  line-height: 1.4;
  margin-top: 2px;
`;

const ExperimentalBadge = styled.span`
  padding: 1px 8px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
  color: #c2410c;
  background: rgba(249, 115, 22, 0.14);

  :root.dark-mode & {
    color: #fdba74;
    background: rgba(249, 115, 22, 0.2);
  }
`;

/** The model's state, under the switch, indented to line up with the title. */
const StatusRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px 12px 60px;
  font-size: 13px;
  color: var(--opt-text-tertiary);

  &[hidden] { display: none; }
`;

const StatusText = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  line-height: 1.4;
  outline: none;
`;

const DownloadProgress = styled.progress`
  flex: 1;
  height: 6px;
  border: none;
  border-radius: 3px;
  overflow: hidden;
  background: var(--opt-segment-bg);
  appearance: none;

  &::-webkit-progress-bar { background: var(--opt-segment-bg); border-radius: 3px; }
  &::-webkit-progress-value { background: #1a73e8; border-radius: 3px; transition: width 0.2s ease; }
`;

const ReadyIcon = styled(CheckCircleFilled)`
  color: #16a34a;
`;

const SectionFooter = styled.p`
  font-size: 12px;
  color: var(--opt-text-secondary);
  padding: 6px 4px 20px;
  margin: 0;
  line-height: 1.5;
`;

/* ── Component ── */

/** Features still being tried out. Each one is off until the user turns it on here. */
const Labs: React.FC = () => {
  const { t } = useI18n();
  const [localModel, setLocalModel] = useConfigField('labLocalModelEnabled', false);
  const { state, progress, download, cancel } = useLocalModelDownload(() =>
    messageManager.error(t('labs_local_model_download_failed')),
  );
  const cannotRun = state === 'unsupported' || state === 'unavailable';
  // The download and cancel buttons disappear once used; focus moves to the status they leave behind.
  const statusText = useRef<HTMLSpanElement>(null);
  const focusStatus = () => requestAnimationFrame(() => statusText.current?.focus());

  const startDownload = () => {
    focusStatus();
    download().finally(focusStatus);
  };

  const handleLocalModelChange = (checked: boolean) => {
    setLocalModel(checked);
    messageManager.success(checked ? t('labs_local_model_enabled') : t('labs_local_model_disabled'));
  };

  const status = (() => {
    if (progress !== null) {
      return (
        <>
          <StatusText ref={statusText} tabIndex={-1}>
            {t('labs_local_model_downloading', { percent: String(Math.round(progress * 100)) })}
            <DownloadProgress max={1} value={progress} aria-label={t('labs_local_model_download')} />
          </StatusText>
          <Button size="small" onClick={cancel}>{t('cancel')}</Button>
        </>
      );
    }
    switch (state) {
      case 'available':
        return <StatusText ref={statusText} tabIndex={-1}><ReadyIcon />{t('labs_local_model_ready')}</StatusText>;
      case 'downloadable':
        return (
          <>
            <StatusText ref={statusText} tabIndex={-1}><InfoCircleOutlined />{t('labs_local_model_needs_download')}</StatusText>
            <Button size="small" type="primary" onClick={startDownload}>{t('labs_local_model_download')}</Button>
          </>
        );
      case 'downloading':
        return <StatusText ref={statusText} tabIndex={-1}><LoadingOutlined />{t('labs_local_model_chrome_downloading')}</StatusText>;
      case 'unavailable':
        return <StatusText ref={statusText} tabIndex={-1}><InfoCircleOutlined />{t('labs_local_model_device_unavailable')}</StatusText>;
      case 'unsupported':
        return <StatusText ref={statusText} tabIndex={-1}><InfoCircleOutlined />{t('labs_local_model_browser_unsupported')}</StatusText>;
      default:
        return null;
    }
  })();

  return (
    <PageShell route={OptionsRoute.LABS} subtitle={t('labs_desc')}>
      <SettingGroup>
        <SettingRow $last={!status}>
          <IconSquircle><ExperimentOutlined /></IconSquircle>
          <RowContent>
            <RowTitle>
              {t('labs_local_model')}
              <ExperimentalBadge>{t('labs_experimental_badge')}</ExperimentalBadge>
            </RowTitle>
            <RowSubtitle>{t('labs_local_model_desc')}</RowSubtitle>
          </RowContent>
          <Switch checked={localModel && !cannotRun} disabled={cannotRun} onChange={handleLocalModelChange} />
        </SettingRow>
        {/* A polite live region, so the download's progress and end are announced. */}
        <StatusRow role="status" hidden={!status}>{status}</StatusRow>
      </SettingGroup>
      <SectionFooter>{t('labs_local_model_warning')}</SectionFooter>
    </PageShell>
  );
};

export default Labs;
