import { TranscriptDb } from './transcript-db';
import type { TranscriptReader } from './types';

/**
 * For extension pages (side panel, options). To change transcripts, send the background a message.
 * Not for content scripts: there IndexedDB belongs to meet.google.com, not to the extension.
 */
export const transcriptReader: TranscriptReader = new TranscriptDb();
