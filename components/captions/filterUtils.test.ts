import { expect, it } from 'vitest';
import type { Transcript } from '~shared/transcripts/types';
import { filterTranscripts, meetingNamesOf, speakersOf } from './filterUtils';

const line = (session: string, activeSpeaker: string, meetingName: string): Transcript =>
  ({ session, activeSpeaker, meetingName, talkContent: '', timestamp: 0 });
const lines = [line('1', 'Ann', 'Standup'), line('2', 'Bob', ''), line('3', 'Ann', 'Review'), line('4', 'Bob', 'Review')];
const sessions = (speakers: string[], meeting: string) => filterTranscripts(lines, speakers, meeting).map((item) => item.session);

it('lists speakers and meetings once, in order, without lines that have no meeting', () => {
  expect(speakersOf(lines)).toEqual(['Ann', 'Bob']);
  expect(meetingNamesOf(lines)).toEqual(['Standup', 'Review']);
});

it('filters by any of the speakers and by the meeting', () => {
  expect(filterTranscripts(lines, [], '')).toBe(lines);
  expect(sessions(['Ann'], '')).toEqual(['1', '3']);
  expect(sessions(['Ann', 'Bob'], 'Review')).toEqual(['3', '4']);
  expect(sessions(['Bob'], 'Standup')).toEqual([]);
});
