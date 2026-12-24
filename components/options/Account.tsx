import React, { useState, useEffect, useCallback } from 'react';
import Card from 'antd/es/card';
import List from 'antd/es/list';
import Button from 'antd/es/button';
import Upload from 'antd/es/upload';
import Spin from 'antd/es/spin';
import message from 'antd/es/message';
import Modal from 'antd/es/modal';
import Empty from 'antd/es/empty';
import Popconfirm from 'antd/es/popconfirm';
import FolderOutlined from '@ant-design/icons/es/icons/FolderOutlined';
import UploadOutlined from '@ant-design/icons/es/icons/UploadOutlined';
import DeleteOutlined from '@ant-design/icons/es/icons/DeleteOutlined';
import CloudDownloadOutlined from '@ant-design/icons/es/icons/CloudDownloadOutlined';
import { GoogleDriveService as DriveService } from "~utils/google-drive"
import dayjs from 'dayjs';
import openSidePanel from "~utils/open-side-panel";
import { sendBackgroundMessage } from '~background/message-center';

interface DriveFile {
    id: string;
    name: string;
    mimeType: string;
    modifiedTime: string;
}

const Account = () => {
    const [backupFiles, setBackupFiles] = useState<DriveFile[]>([]);
    const [, setBackupFolder] = useState<DriveFile | null>(null);
    const [loading, setLoading] = useState(false);
    const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
    const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
    const driveService = DriveService.getInstance();

    const loadBackupFolder = useCallback(async () => {
        try {
            setLoading(true);
            const folder = await driveService.getBackupFolder();
            setBackupFolder(folder);

            if (folder) {
                const files = await driveService.listBackupFiles();
                setBackupFiles(files);
            }
        } catch (error) {
            console.error('Error loading backup folder:', error);
        } finally {
            setLoading(false);
        }
    }, [driveService]);

    useEffect(() => {
        loadBackupFolder();
    }, [loadBackupFolder]);

    const handleUpload = async (file: File) => {
        try {
            setLoading(true);
            const success = await driveService.uploadFile(file);
            if (success) {
                message.success('File uploaded successfully to backup folder');
                // 刷新文件列表
                loadBackupFolder();
            }
        } catch (error) {
            console.error('Error uploading file:', error);
        } finally {
            setLoading(false);
        }
        return false; // 阻止自动上传
    };

    const handleDeleteFile = async (fileId: string) => {
        try {
            setDeletingFileId(fileId);
            const success = await driveService.deleteFile(fileId);
            if (success) {
                message.success('File deleted successfully');
                // 从列表中移除已删除的文件
                setBackupFiles(backupFiles.filter(file => file.id !== fileId));
            }
        } catch (error) {
            console.error('Error deleting file:', error);
        } finally {
            setDeletingFileId(null);
        }
    };

    const handleLoadFile = async (fileId: string, fileName: string) => {
        try {
            setLoadingFileId(fileId);

            // 从文件名中提取日期（假设文件名格式为 YYYY-MM-DD.json）
            const dateMatch = fileName.match(/(\d{4}-\d{2}-\d{2})\.json/);
            if (!dateMatch) {
                message.error('Invalid backup file name format. Expected YYYY-MM-DD.json');
                return;
            }

            const dateStr = dateMatch[1];
            const date = dayjs(dateStr);

            // 下载文件内容
            const fileContent = await driveService.downloadFile(fileId);

            // 确认是否覆盖本地记录
            Modal.confirm({
                title: 'Restore Backup',
                content: `This will overwrite any existing chat records for ${dateStr}. Continue?`,
                onOk: async () => {
                    try {
                        // 只恢复特定日期的记录
                        if (Array.isArray(fileContent)) {
                            // 使用后台消息处理器恢复记录，并传递日期参数
                            sendBackgroundMessage({
                                action: 'restoreRecords',
                                data: fileContent,
                                date: date.valueOf() // 转换为时间戳
                            });

                            message.success(`Successfully restored chat records for ${dateStr}`);

                            // 打开侧边面板
                            try {
                                await openSidePanel();
                            } catch (error) {
                                console.error('Failed to open sidepanel after restore:', error);
                            }
                        } else {
                            message.error('Invalid backup file format');
                        }
                    } catch (error) {
                        console.error('Error restoring records:', error);
                        message.error('Failed to restore chat records');
                    }
                },
                okText: 'Yes, Overwrite',
                cancelText: 'Cancel',
            });
        } catch (error) {
            console.error('Error loading file:', error);
            message.error('Failed to load backup file');
        } finally {
            setLoadingFileId(null);
        }
    };

    return (
        <Card title="Your backup file in Google Drive" extra={<Button icon={<FolderOutlined />} onClick={loadBackupFolder}>Refresh</Button>}>
            <div style={{ marginBottom: 16 }}>
                <Upload
                    beforeUpload={handleUpload}
                    showUploadList={false}
                    disabled={loading}
                >
                    <Button icon={<UploadOutlined />}>Upload File</Button>
                </Upload>
            </div>

            <Spin spinning={loading}>
                <h3>Backup Files</h3>
                {backupFiles.length > 0 ? (
                    <List
                        dataSource={backupFiles}
                        renderItem={(file) => (
                            <List.Item
                                actions={[
                                    <Button
                                        key="load"
                                        type="primary"
                                        icon={<CloudDownloadOutlined />}
                                        onClick={() => handleLoadFile(file.id, file.name)}
                                        loading={loadingFileId === file.id}
                                    >
                                        Load
                                    </Button>,
                                    <Popconfirm
                                        key="delete"
                                        title="Delete file"
                                        description={`Are you sure you want to delete "${file.name}"?`}
                                        onConfirm={() => handleDeleteFile(file.id)}
                                        okText="Yes"
                                        cancelText="No"
                                    >
                                        <Button
                                            type="text"
                                            danger
                                            icon={<DeleteOutlined />}
                                            loading={deletingFileId === file.id}
                                        >
                                            Delete
                                        </Button>
                                    </Popconfirm>
                                ]}
                            >
                                <List.Item.Meta
                                    title={file.name}
                                    description={`Type: ${file.mimeType} | Modified: ${new Date(file.modifiedTime).toLocaleString()}`}
                                />
                            </List.Item>
                        )}
                    />
                ) : (
                    <Empty description="No backup files found" />
                )}
            </Spin>
        </Card>
    );
};

export default Account;
