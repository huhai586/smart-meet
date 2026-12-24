/**
 * 退出通话时同步模块
 * 监听退出通话事件，自动同步当天的会议记录到 Google Drive
 */

import { autoSyncService } from "./auto-sync-service";
import dayjs from "dayjs";
import { takeUnsynced } from "./sync-on-tab-close";
import { getSyncNotificationText } from "~utils/i18n-sync";
import { getConfigValue } from "~utils/appConfig";

/**
 * 显示通知（发送消息到 content script）
 */
function showNotification(title: string, content: string, type: 'success' | 'error' | 'warning' | 'info' = 'info'): void {
    try {
        // 向所有 Google Meet 标签页发送通知消息
        chrome.tabs.query({ url: 'https://meet.google.com/*' }, (tabs) => {
            tabs.forEach((tab) => {
                if (tab.id) {
                    chrome.tabs.sendMessage(tab.id, {
                        action: 'show-sync-notification',
                        data: { type, title, content }
                    }).catch((error) => {
                        console.warn('发送通知到标签页失败:', tab.id, error);
                    });
                }
            });
        });
    } catch (error) {
        console.error('显示通知时出错:', error);
    }
}

/**
 * 检查是否启用了自动同步
 */
async function isAutoSyncEnabled(): Promise<boolean> {
    const v = await getConfigValue('autoSyncOnLeave');
    // 默认开启
    const enabled = v !== false;
    return enabled;
}

/**
 * 处理退出通话时的同步请求
 */
export async function handleLeaveCallSync(): Promise<void> {
    // 检查是否启用了自动同步
    const autoSyncEnabled = await isAutoSyncEnabled();
    if (!autoSyncEnabled) {
        return;
    }
    
    try {
        // 获取今天的日期
        const today = dayjs().format('YYYY-MM-DD');
        
        // 先检查是否有数据
        let meetingData;
        try {
            meetingData = await autoSyncService.getMeetingData(today);
        } catch (error) {
            console.error('获取会议数据失败:', error);
            const text = await getSyncNotificationText.getDataFailed();
            showNotification(text.title, text.description, 'error');
            return;
        }
        
        if (!meetingData || (Array.isArray(meetingData) && meetingData.length === 0)) {
            const text = await getSyncNotificationText.noData();
            showNotification(text.title, text.description, 'info');
            return;
        }
        
        const messageCount = Array.isArray(meetingData) ? meetingData.length : 0;
        
        // 执行同步
        let result = false;
        try {
            result = await autoSyncService.autoSync(today);
        } catch (error) {
            console.error('同步过程中发生异常:', error);
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            const text = await getSyncNotificationText.error(errorMessage);
            showNotification(text.title, text.description, 'error');
            return;
        }
        
        if (result) {
            const text = await getSyncNotificationText.success(messageCount);
            showNotification(text.title, text.description, 'success');
        } else {
            // 同步失败（返回 false）
            console.warn('会议记录同步失败（返回 false）');
            const text = await getSyncNotificationText.failed();
            showNotification(text.title, text.description, 'warning');
        }
    } catch (error) {
        // 捕获所有未预期的错误
        console.error('处理同步请求时发生未预期的错误:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const text = await getSyncNotificationText.error(errorMessage);
        showNotification(text.title, text.description, 'error');
    }
}

/**
 * 初始化退出通话同步监听器
 */
export function initLeaveCallSync(): void {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.action === 'sync-on-leave-call') {
            // 这里会同步，关闭标签页时就不用再同步一遍
            if (sender.tab?.id !== undefined) void takeUnsynced(sender.tab.id);

            // 异步处理同步
            handleLeaveCallSync()
                .then(() => {
                    sendResponse({ success: true });
                })
                .catch((error) => {
                    console.error('处理同步请求时出错:', error);
                    sendResponse({ success: false, error: error.message });
                });
            
            // 返回 true 表示异步响应
            return true;
        }
    });
}
