import dayjs from "dayjs";
import { GoogleDriveService } from "~utils/google-drive";
import { transcriptStore } from "~background/transcript-store";
import { messageCenter } from "./message-center";
import type { Transcript } from "~shared/transcripts/types";
import type { IGoogleDriveFile } from "~utils/types/google-drive.types";
import { getConfigValue } from "~utils/appConfig";

/**
 * 浏览器启动时自动同步服务
 * 负责在浏览器启动时检查并同步最近5天的数据
 * 逻辑：只检查本地是否有该日期的记录，有就跳过，没有就从 Google Drive 下载
 */
export class BrowserStartupSyncService {
    private static instance: BrowserStartupSyncService;
    private driveService = GoogleDriveService.getInstance();

    private constructor() { }

    static getInstance(): BrowserStartupSyncService {
        if (!BrowserStartupSyncService.instance) {
            BrowserStartupSyncService.instance = new BrowserStartupSyncService();
        }
        return BrowserStartupSyncService.instance;
    }

    /**
     * 初始化浏览器启动监听器
     */
    initStartupListener(): void {
        chrome.runtime.onStartup.addListener(async () => {
            const isEnabled = await getConfigValue('autoSyncOnStartup') === true;

            if (isEnabled) {
                await this.syncRecentData();
            }
        });
    }

    /**
     * 同步最近5天的数据
     */
    async syncRecentData(): Promise<void> {
        try {
            // 1. 获取最近5天的日期
            const today = dayjs();
            const datesToSync: string[] = [];
            for (let i = 0; i < 5; i++) {
                datesToSync.push(today.subtract(i, 'day').format('YYYY-MM-DD'));
            }

            // 2. 检查 Google Drive 认证状态（非交互式）
            const authenticated = await this.driveService.authenticate(false);
            if (!authenticated) {
                return;
            }

            // 3. 获取本地已有数据的日期
            const localDays = await transcriptStore.getDays();

            // 4. 获取 Google Drive 上的文件列表
            const driveFiles = await this.driveService.listBackupFiles();

            // 5. 检查每个日期的数据
            for (const date of datesToSync) {
                await this.syncDateIfNeeded(date, localDays, driveFiles);
            }
        } catch (error) {
            console.error('浏览器启动同步失败:', error);
        }
    }

    /**
     * 检查并同步指定日期的数据
     * 简化逻辑：只检查本地是否有该日期的记录，有就跳过，没有就下载
     */
    private async syncDateIfNeeded(
        date: string,
        localDays: string[],
        driveFiles: IGoogleDriveFile[]
    ): Promise<void> {
        try {
            // 1. 检查本地是否已有该日期的数据
            const hasLocalData = localDays.includes(date);

            if (hasLocalData) {
                return;
            }

            // 2. 查找 Google Drive 上对应的文件
            const fileName = `${date}.json`;
            const driveFile = driveFiles.find(f => f.name === fileName);

            if (!driveFile) {
                return;
            }

            // 3. 本地没有数据，从 Google Drive 下载
            await this.downloadAndRestoreData(date, driveFile.id);
        } catch (error) {
            console.error(`同步 ${date} 数据时出错:`, error);
        }
    }

    /**
     * 从 Google Drive 下载并恢复数据
     */
    private async downloadAndRestoreData(date: string, fileId: string): Promise<void> {
        try {
            // 1. 下载文件内容
            const fileContent = await this.driveService.downloadFile(fileId);

            // 2. 验证数据格式
            if (!Array.isArray(fileContent)) {
                console.error(`${date}: 下载的数据格式不正确`);
                return;
            }

            const records = fileContent as Transcript[];

            // 3. 恢复数据到本地存储
            await messageCenter.handleMessage({
                action: 'restoreRecords',
                data: records,
                date: date
            }, {}, () => { });
        } catch (error) {
            console.error(`${date}: 下载并恢复数据失败:`, error);
        }
    }

    /**
     * 手动触发同步（用于测试或手动调用）
     */
    async manualSync(): Promise<void> {
        await this.syncRecentData();
    }
}

/**
 * 初始化浏览器启动同步服务
 */
export function initBrowserStartupSync(): void {
    const syncService = BrowserStartupSyncService.getInstance();
    syncService.initStartupListener();
}
