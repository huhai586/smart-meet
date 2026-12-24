// @vitest-environment happy-dom
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import dayjs, { type Dayjs } from 'dayjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Transcript } from '~shared/transcripts/types';

const { read, context } = vi.hoisted(() => ({ read: vi.fn(), context: { selectedDate: null as Dayjs | null } }));
vi.mock('../utils/getCaptions', () => ({ default: read }));
vi.mock('../contexts/DateContext', () => ({ useDateContext: () => context }));

import useTranscripts from './useTranscripts';

const line = (session: string, talkContent = session): Transcript =>
  ({ session, talkContent, timestamp: 0, activeSpeaker: '', meetingName: '' });

let root: Root;
let shown: Transcript[];
let receive: (message: { action: string; data?: Transcript }) => void;

const Probe = () => {
  [shown] = useTranscripts();
  return null;
};
const render = () => act(async () => root.render(createElement(Probe)));
const send = (action: string, data?: Transcript) => act(async () => receive({ action, data }));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('chrome', {
    runtime: { onMessage: { addListener: (listener: typeof receive) => { receive = listener; }, removeListener: vi.fn() } },
    storage: { onChanged: { addListener: vi.fn(), removeListener: vi.fn() } },
  });
  read.mockReset();
  context.selectedDate = dayjs(0);
  root = createRoot(document.createElement('div'));
});

afterEach(() => act(async () => root.unmount()));

it('adds and updates live lines without reading again', async () => {
  read.mockResolvedValue([line('a')]);
  await render();
  await send('transcripts-updated', line('b'));
  await send('transcripts-updated', line('b', 'longer'));

  expect(shown).toEqual([line('a'), line('b', 'longer')]);
  expect(read).toHaveBeenCalledOnce();
});

it('drops lines that a restore or a clear removed', async () => {
  read.mockResolvedValueOnce([line('old')]).mockResolvedValueOnce([line('restored')]).mockResolvedValueOnce([]);
  await render();

  await send('transcripts-updated');
  expect(shown).toEqual([line('restored')]);

  await send('transcripts-updated');
  expect(shown).toEqual([]);
});

it('keeps a line that arrives while the day is being read', async () => {
  let finishReading: (records: Transcript[]) => void = () => {};
  read.mockReturnValue(new Promise((resolve) => { finishReading = resolve; }));
  await render();
  await send('transcripts-updated', line('live'));
  await act(async () => finishReading([line('stored')]));

  expect(shown).toEqual([line('stored'), line('live')]);
});

it('ignores a slow read of a day that is no longer selected', async () => {
  let finishFirst: (records: Transcript[]) => void = () => {};
  read.mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve; })).mockResolvedValueOnce([line('second day')]);
  await render();
  context.selectedDate = dayjs(0).add(1, 'day');
  await render();
  await act(async () => finishFirst([line('first day')]));

  expect(shown).toEqual([line('second day')]);
});

it('leaves out a line of today while another day is shown', async () => {
  read.mockResolvedValue([line('a')]);
  await render();
  await send('transcripts-updated', { ...line('today'), timestamp: dayjs(0).add(3, 'day').valueOf() });

  expect(shown).toEqual([line('a')]);
});
