import type { Transcript } from './types';

/** `list` with `record` in place of its earlier version, or added at the end when it is a new line. */
export const upsertTranscript = (list: Transcript[], record: Transcript): Transcript[] => {
  // From the end: the line being updated is nearly always one of the latest
  const index = list.findLastIndex((item) => item.session === record.session);
  return index === -1 ? [...list, record] : list.with(index, record);
};
