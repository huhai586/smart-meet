import { meetingCodeFromUrl } from './meeting-language';

/** The parts of a Google Calendar event that can carry its video call. */
export interface EventConference {
  hangoutLink?: string;
  conferenceData?: { entryPoints?: { uri: string; entryPointType: string }[] };
}

/**
 * The Google Meet room of a calendar event, or null when it has none: no video call, or one on another
 * service (a Zoom or Teams add-on also fills in a "video" entry point).
 */
export const googleMeetLink = (event: EventConference): string | null => {
  const videoLinks = (event.conferenceData?.entryPoints ?? [])
    .filter((entry) => entry.entryPointType === 'video')
    .map((entry) => entry.uri);
  return [event.hangoutLink, ...videoLinks].find((uri) => meetingCodeFromUrl(uri) !== null) ?? null;
};
