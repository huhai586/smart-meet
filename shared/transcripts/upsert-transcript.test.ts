import { describe, expect, it } from 'vitest';
import { upsertTranscript } from './upsert-transcript';
import type { Transcript } from './types';

const line = (session: string, talkContent = ''): Transcript =>
  ({ session, talkContent, timestamp: 0, activeSpeaker: '', meetingName: '' });

describe('upsertTranscript', () => {
  it('adds a new line at the end', () => {
    expect(upsertTranscript([line('a')], line('b'))).toEqual([line('a'), line('b')]);
  });

  it('updates a line in place without changing the original list', () => {
    const list = [line('a'), line('b')];
    expect(upsertTranscript(list, line('a', 'longer'))).toEqual([line('a', 'longer'), line('b')]);
    expect(list[0].talkContent).toBe('');
  });
});
