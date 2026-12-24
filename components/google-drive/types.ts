import type { IGoogleDriveFile } from '~utils/types/google-drive.types';

/** A backup as Drive lists it; `size` is a string of bytes there. */
export type DriveFile = IGoogleDriveFile;

export interface DriveFolder {
  id: string;
  name: string;
  modifiedTime: string;
}

export interface SyncSummary {
  uploaded: string[];
  skipped: string[];
  totalMessages: number;
}

export interface ConflictData {
  fileName: string;
  localDate: string;
  localSize: number;
  remoteSize: number;
  localCount: number;
  remoteCount: number;
  contentEqual?: boolean;
}

export interface RestoreResult {
  success: boolean;
  date: string;
  message?: string;
} 