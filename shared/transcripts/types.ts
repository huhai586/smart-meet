import type { Dayjs } from 'dayjs';

/** A caption line as read from Meet. */
export interface Captions {
  session: string;
  activeSpeaker: string;
  talkContent: string;
}

/** One caption line. `session` identifies the line, `timestamp` is when it was last updated. */
export type Transcript = Captions & { timestamp: number; meetingName: string };

/** What any extension page may do with the stored transcripts. */
export interface TranscriptReader {
  /** The lines of one day, oldest first. */
  getDay(date: Dayjs): Promise<Transcript[]>;
  /** The lines from the start of `from` to the end of `to`, oldest first. */
  getRange(from: Dayjs, to: Dayjs): Promise<Transcript[]>;
  /** The days (YYYY-MM-DD) that have at least one line, oldest first. */
  getDays(): Promise<string[]>;
}

/** Changing the transcripts is up to the background, which also tells the open pages about it. */
export interface TranscriptStore extends TranscriptReader {
  put(record: Transcript): Promise<void>;
  putMany(records: Transcript[]): Promise<void>;
  /** Swaps one day for the lines of `records` that fall on it. */
  replaceDay(date: Dayjs, records: Transcript[]): Promise<void>;
  replaceAll(records: Transcript[]): Promise<void>;
  deleteDay(date: Dayjs): Promise<void>;
  clear(): Promise<void>;
}
