import { useState, useCallback } from 'react';
import message from 'antd/es/message';
import Modal from 'antd/es/modal';
import useI18n from '~utils/i18n';
import backupService from '../services/BackupService';
import type { SyncSummary, ConflictData } from '../types';
import type { ConflictResolutionResult } from '../ConflictModal';

/**
 * 渲染同步摘要内容
 */
const SyncSummaryContent = ({ summary }: { summary: SyncSummary }) => (
  <div>
    <p>Successfully uploaded {summary.totalMessages} messages.</p>
    {summary.uploaded.length > 0 && (
      <>
        <p>Synced dates ({summary.uploaded.length}):</p>
        <ul>
          {summary.uploaded.map(date => (
            <li key={date}>{date}</li>
          ))}
        </ul>
      </>
    )}
    {summary.skipped.length > 0 && (
      <>
        <p>Skipped dates ({summary.skipped.length}):</p>
        <ul>
          {summary.skipped.map(date => (
            <li key={date}>{date}</li>
          ))}
        </ul>
      </>
    )}
  </div>
);

/**
 * 处理备份同步逻辑
 */
export const useBackupSync = (
  showConflictModal: (conflict: ConflictData, onResolve: (result: ConflictResolutionResult) => void) => void,
  alwaysOverwrite: boolean,
  alwaysSkip: boolean,
  refreshFiles: () => void,
  resetConflictState?: () => void
) => {
  const { t } = useI18n();
  const [syncing, setSyncing] = useState(false);

  /**
   * 显示同步结果摘要
   */
  const showSyncSummary = useCallback((summary: SyncSummary) => {
    Modal.success({
      title: 'Sync Summary',
      width: 500,
      content: <SyncSummaryContent summary={summary} />
    });
  }, []);

  /**
   * 处理同步操作
   */
  const handleSync = useCallback(async () => {
    try {
      // 重置冲突解决状态
      if (resetConflictState) {
        resetConflictState();
      }
      setSyncing(true);

      // 在同步过程中维护本地的冲突解决状态
      let localAlwaysOverwrite = alwaysOverwrite;
      let localAlwaysSkip = alwaysSkip;

      const handleConflict = async (conflict: ConflictData): Promise<boolean> => {
        // 如果用户已经选择了始终覆盖或始终跳过，则不显示对话框
        if (localAlwaysOverwrite) {
          return true;
        }
        if (localAlwaysSkip) {
          return false;
        }

        return new Promise((resolve) => {
          showConflictModal(conflict, (result) => {
            // 更新本地状态
            if (result.alwaysOverwrite) {
              localAlwaysOverwrite = true;
            }
            if (result.alwaysSkip) {
              localAlwaysSkip = true;
            }
            resolve(result.overwrite);
          });
        });
      };

      const summary = await backupService.syncToGoogleDrive(
        localAlwaysOverwrite,
        localAlwaysSkip,
        handleConflict
      );
      if (summary.uploaded.length === 0 && summary.skipped.length === 0) {
        return;
      }

      // 显示同步结果
      showSyncSummary(summary);
      refreshFiles(); // 刷新文件列表
    } catch (error) {
      console.error("Sync failed:", error);
      message.error(t('calendar_sync_error_default'));
    } finally {
      setSyncing(false);
    }
  }, [alwaysOverwrite, alwaysSkip, refreshFiles, resetConflictState, showConflictModal, showSyncSummary, t]);

  return {
    syncing,
    handleSync
  };
};

export default useBackupSync; 