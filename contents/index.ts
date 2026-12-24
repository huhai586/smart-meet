import type { PlasmoCSConfig } from "plasmo"
import type { Captions, Transcript } from '~shared/transcripts/types';
import { startCapture, stopCapture } from '~utils/meet-captions/capture';
import { createLineSender } from '~utils/meet-captions/line-sender';
import getIsExtensionDisabled from '../utils/get-is-extension-disabled';
import { onConfigChanged } from '../utils/appConfig';

let isExtensionEnabled = true;

const lines = createLineSender<Transcript>((data) => {
    chrome.runtime.sendMessage({ data, action: 'addOrUpdateRecords' });
});

const addOrUpdateRecords = (incomingData: Captions) => {
    lines.push({ ...incomingData, timestamp: Date.now(), meetingName: document.title });
};

/** 停止采集，并立刻发送还没发出的字幕 */
const stop = () => {
    stopCapture();
    lines.flush();
};

/**
 * 监听退出通话按钮点击
 * 使用事件委托，简单高效
 */
const setupLeaveCallListener = () => {
    console.log('设置退出通话按钮监听器');

    // 使用事件委托监听所有点击事件
    document.addEventListener('click', (event) => {
        if (!isExtensionEnabled) return;
        const target = event.target as Element;

        // 使用 closest 查找最近的按钮元素
        const button = target.closest('button');

        if (button) {
            const ariaLabel = button.getAttribute('aria-label') || '';

            // 通过 aria-label 判断是否是退出通话按钮（支持多语言）
            const leaveCallKeywords = [
                'Leave call', 'leave call',
                'End call', 'end call',
                '退出通话', '结束通话', '离开'
            ];

            const isLeaveCallButton = leaveCallKeywords.some(keyword => ariaLabel.includes(keyword));

            if (isLeaveCallButton) {
                console.log('检测到退出通话按钮被点击');

                // 停止字幕捕获
                stop();

                // 延迟一小段时间再同步，确保最后的记录已保存
                setTimeout(() => {
                    chrome.runtime.sendMessage({
                        action: 'sync-on-leave-call'
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            console.error('发送同步请求失败:', chrome.runtime.lastError);
                        } else {
                            console.log('同步请求已发送', response);
                        }
                    });
                }, 1000); // 延迟1秒
            }
        }
    }, true); // 使用捕获阶段，确保能捕获到事件

    console.log('退出通话按钮监听器已设置（使用事件委托）');
};

/** @param skipExisting - 不记录当前已在屏幕上的字幕 */
const start = (skipExisting = false) => {
    getIsExtensionDisabled().then((disabled: boolean) => {
        isExtensionEnabled = !disabled;
        if (!disabled) startCapture(addOrUpdateRecords, { skipExisting });
    });
}

console.log('content.ts', 'loaded')
chrome.runtime.onMessage.addListener((message, _sender, _sendResponse) => {
    if (message.action === 'toggleSwitch') {
        start()
    }
});

// 实时响应 options 页面的开关变更
onConfigChanged((changes) => {
    if (!('isExtensionDisabled' in changes)) return;
    const disabled = !!(changes.isExtensionDisabled as { value: boolean } | undefined)?.value;
    if (disabled) {
        isExtensionEnabled = false;
        stop();
        console.log('content.ts', 'extension disabled via options');
    } else {
        // What is on screen was said while the extension was off
        start(true);
        console.log('content.ts', 'extension enabled via options');
    }
});

setupLeaveCallListener();
window.addEventListener('pagehide', lines.flush);
start();

export const config: PlasmoCSConfig = {
    matches: ["https://meet.google.com/*"],
    all_frames: true
}

// @ts-expect-error - Adding debug property to window
window.huhai = addOrUpdateRecords
