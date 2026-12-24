import type { Transcript } from '../../hooks/useTranscripts';

/** The different speakers, in the order they first spoke. */
export const speakersOf = (transcripts: Transcript[]): string[] =>
  [...new Set(transcripts.map((transcript) => transcript.activeSpeaker))];

/** The different meetings, in the order they come up. */
export const meetingNamesOf = (transcripts: Transcript[]): string[] =>
  [...new Set(transcripts.map((transcript) => transcript.meetingName))].filter(Boolean);

/** The lines of the chosen speakers and meeting; choosing none means all of them. */
export const filterTranscripts = (transcripts: Transcript[], speakers: string[], meetingName: string): Transcript[] => {
  if (speakers.length === 0 && !meetingName) return transcripts;
  return transcripts.filter((transcript) =>
    (speakers.length === 0 || speakers.includes(transcript.activeSpeaker)) &&
    (!meetingName || transcript.meetingName === meetingName));
};
