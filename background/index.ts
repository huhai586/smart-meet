import initialDataPersistence from "./message-center";
import { updateBadgeText } from "./set-badge-text";
import { detectAndSetBrowserLanguage } from "./utils/language-utils";
import { initLeaveCallSync } from "./sync-on-leave";
import { initTabCloseSync } from "./sync-on-tab-close";
import { initBrowserStartupSync } from "./browser-startup-sync";
import { initVocabDriveSync } from "./vocab-drive-sync";
import { initCalendarAutoSync } from "./calendar-auto-sync";
import { initMeetingReminders } from "./meeting-reminders";
import { initTranslationCenter } from "./translation-center";
import { initPhoneticLookup } from "./phonetic";

import { migrateToAppConfig, cleanupLegacyFlatKeys } from "../utils/appConfig";
import { FeedbackSource, getFeedbackUrl } from "../utils/feedback";
import { OptionsRoute, openOptions } from "../utils/options-routes";

/**
 * 背景页入口文件
 * 负责初始化各个模块
 */

// 监听插件安装事件
chrome.runtime.onInstalled.addListener(async (details) => {
    console.log('插件安装事件触发:', details.reason);

    if (details.reason === 'install') {
        // 首次安装时检测并设置浏览器语言
        try {
            const detectedLanguage = await detectAndSetBrowserLanguage();
            console.log('已根据浏览器语言自动设置插件语言:', detectedLanguage.name);
        } catch (error) {
            console.error('设置浏览器语言时出错:', error);
        }

        // 首次安装时打开欢迎页面
        // 由于Plasmo的限制，我们使用options页面并导航到欢迎部分
        openOptions(OptionsRoute.WELCOME);
        console.log('首次安装，打开欢迎页面');
    } else if (details.reason === 'update') {
        // 更新时的处理逻辑（可选）
        console.log('插件已更新到版本:', chrome.runtime.getManifest().version);
    }
});

// 后台服务初始化函数
function initBackgroundService() {
    console.log('初始化背景页服务...');

    // 迁移旧存储键到统一 appConfig
    migrateToAppConfig().catch((err) => console.error('appConfig migration error:', err));
    // 清理遗留的旧扁平键（对已完成迁移的用户同样执行一次）
    cleanupLegacyFlatKeys().catch((err) => console.error('appConfig cleanup error:', err));

    // 卸载时打开反馈页，把一部分不满收进自己的渠道
    getFeedbackUrl(FeedbackSource.UNINSTALL)
        .then((url) => chrome.runtime.setUninstallURL(url))
        .catch((err) => console.error('setUninstallURL error:', err));

    // 初始化徽章文本
    updateBadgeText();

    // 初始化统一消息处理中心（含数据持久化与系统消息）
    initialDataPersistence();

    // 初始化退出通话同步
    initLeaveCallSync();

    // 没点退出、直接关闭会议标签页时的同步
    initTabCloseSync();

    // 初始化浏览器启动同步
    initBrowserStartupSync();

    // 词汇同步（默认关闭，由用户在词汇页开启）
    initVocabDriveSync();

    // 初始化 Google Calendar 自动同步
    initCalendarAutoSync();

    // 初始化会议提醒通知
    initMeetingReminders();

    // 翻译中心：所有页面的翻译都在这里执行
    initTranslationCenter();

    // 点击单词时的音标（设置里开启后才查）
    initPhoneticLookup();
}

// 执行初始化
initBackgroundService();
export { }

console.log("Background service worker initialized successfully.");


