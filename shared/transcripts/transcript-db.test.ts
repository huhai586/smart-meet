import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import dayjs from 'dayjs';
import { TranscriptDb } from './transcript-db';
import type { Transcript } from './types';

const DAY_1 = dayjs('2026-09-01');
const DAY_2 = dayjs('2026-09-02');

let databaseNumber = 0;
let name: string;
let db: TranscriptDb;

beforeEach(() => {
  name = `transcript-db-test-${databaseNumber++}`;
  db = new TranscriptDb(name);
});

function record(session: string, timestamp: string): Transcript {
  return {
    session,
    timestamp: dayjs(timestamp).valueOf(),
    activeSpeaker: 'Speaker',
    talkContent: session,
    meetingName: 'Test meeting',
  };
}

const sessions = (records: Transcript[]) => records.map((item) => item.session);

describe('TranscriptDb', () => {
  it('keeps one line per session and reads only the requested day', async () => {
    await db.putMany([record('a', '2026-09-01T09:00:00'), record('b', '2026-09-02T09:00:00')]);
    await db.put({ ...record('a', '2026-09-01T10:00:00'), talkContent: 'longer' });

    await expect(db.getDay(DAY_1)).resolves.toEqual([expect.objectContaining({ session: 'a', talkContent: 'longer' })]);
    expect(sessions(await db.getDay(DAY_2))).toEqual(['b']);
  });

  it('reads a range including both end days, oldest first', async () => {
    await db.putMany([
      record('late', '2026-09-02T23:59:59'),
      record('early', '2026-09-01T00:00:00'),
      record('outside', '2026-09-03T00:00:00'),
    ]);

    expect(sessions(await db.getRange(DAY_1, DAY_2))).toEqual(['early', 'late']);
  });

  it('lists each day once', async () => {
    await db.putMany([
      record('c', '2026-09-04T00:00:00'),
      record('a', '2026-09-01T00:00:00'),
      record('b', '2026-09-01T23:59:59'),
    ]);

    await expect(db.getDays()).resolves.toEqual(['2026-09-01', '2026-09-04']);
  });

  it('deletes one day or everything', async () => {
    await db.putMany([record('a', '2026-09-01T09:00:00'), record('b', '2026-09-02T09:00:00')]);

    await db.deleteDay(DAY_1);
    await expect(db.getDays()).resolves.toEqual(['2026-09-02']);

    await db.clear();
    await expect(db.getDays()).resolves.toEqual([]);
  });

  it('replaces one day and ignores lines of other days', async () => {
    await db.putMany([record('old', '2026-09-01T09:00:00'), record('other', '2026-09-02T09:00:00')]);

    await db.replaceDay(DAY_1, [record('new', '2026-09-01T11:00:00'), record('ignored', '2026-09-02T11:00:00')]);

    expect(sessions(await db.getDay(DAY_1))).toEqual(['new']);
    expect(sessions(await db.getDay(DAY_2))).toEqual(['other']);
  });

  it('replaces everything', async () => {
    await db.put(record('old', '2026-09-03T09:00:00'));

    await db.replaceAll([record('new', '2026-09-01T09:00:00')]);

    await expect(db.getDays()).resolves.toEqual(['2026-09-01']);
  });

  it('keeps the day as it was when replacing it fails halfway', async () => {
    await db.put(record('old', '2026-09-01T09:00:00'));
    const withoutSession = { timestamp: DAY_1.valueOf() } as Transcript;

    await expect(db.replaceDay(DAY_1, [record('new', '2026-09-01T11:00:00'), withoutSession])).rejects.toBeDefined();

    expect(sessions(await db.getDay(DAY_1))).toEqual(['old']);
  });

  // The service worker is started by the very caption it has to store
  it('stores a line that arrives before the database is open, next to the earlier ones', async () => {
    await db.put(record('earlier', '2026-09-01T09:00:00'));

    const restarted = new TranscriptDb(name);
    await restarted.put(record('waking', '2026-09-01T09:01:00'));

    expect(sessions(await restarted.getDay(DAY_1))).toEqual(['earlier', 'waking']);
  });

  it('keeps the last of several updates sent without waiting', async () => {
    await Promise.all(['a', 'ab', 'abc'].map((talkContent) =>
      db.put({ ...record('line', '2026-09-01T09:00:00'), talkContent })));

    await expect(db.getDay(DAY_1)).resolves.toEqual([expect.objectContaining({ talkContent: 'abc' })]);
  });

  it('shows every page the same transcripts', async () => {
    const page = new TranscriptDb(name);
    await page.getDay(DAY_1);

    await db.put(record('live', '2026-09-01T09:00:00'));
    expect(sessions(await page.getDay(DAY_1))).toEqual(['live']);

    await db.replaceDay(DAY_1, [record('restored', '2026-09-01T09:00:00')]);
    expect(sessions(await page.getDay(DAY_1))).toEqual(['restored']);
  });
});
