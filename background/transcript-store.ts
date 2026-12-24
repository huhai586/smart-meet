import { TranscriptDb } from '~shared/transcripts/transcript-db';
import type { TranscriptStore } from '~shared/transcripts/types';

/** The only writer of transcripts. Pages read through shared/transcripts/transcript-reader. */
export const transcriptStore: TranscriptStore = new TranscriptDb();
