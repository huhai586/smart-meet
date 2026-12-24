import { beforeEach, describe, expect, it, vi } from 'vitest';
import dayjs from 'dayjs';
import type { Transcript, TranscriptStore } from '~shared/transcripts/types';

const dependencies = vi.hoisted(() => ({
  storage: {
    getDay: vi.fn(),
    getRange: vi.fn(),
    getDays: vi.fn(),
    put: vi.fn(),
    putMany: vi.fn(),
    replaceDay: vi.fn(),
    replaceAll: vi.fn(),
    deleteDay: vi.fn(),
    clear: vi.fn(),
  },
  handleSyncRequest: vi.fn(),
  broadcastLanguageChange: vi.fn(),
  markUnsynced: vi.fn(),
}));

vi.mock('./sync-manager', () => ({ handleSyncRequest: dependencies.handleSyncRequest }));
vi.mock('./sync-on-tab-close', () => ({ markUnsynced: dependencies.markUnsynced }));
vi.mock('./utils/language-utils', () => ({ broadcastLanguageChange: dependencies.broadcastLanguageChange }));

import { BackgroundMessageHandler } from './message-center';

function record(session = 'session-1'): Transcript {
  return { session, timestamp: dayjs('2026-09-01T09:00:00').valueOf(), meetingName: 'Test meeting' } as Transcript;
}

let sendMessage: ReturnType<typeof vi.fn>;
let localSet: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  Object.values(dependencies.storage).forEach((mock) => mock.mockReset());
  dependencies.storage.getDays.mockResolvedValue(['2026-09-01']);
  dependencies.handleSyncRequest.mockReset();
  dependencies.broadcastLanguageChange.mockReset();

  sendMessage = vi.fn();
  localSet = vi.fn();
  vi.stubGlobal('chrome', {
    runtime: { sendMessage },
    storage: { local: { set: localSet } },
  });
});

function handler(): BackgroundMessageHandler {
  return new BackgroundMessageHandler(dependencies.storage satisfies TranscriptStore);
}

/** The day a storage method was called with. */
const dayOf = (method: ReturnType<typeof vi.fn>) => dayjs(method.mock.calls[0][0]).format('YYYY-MM-DD');

describe('BackgroundMessageHandler', () => {
  it('ignores messages outside the handler contract', async () => {
    await expect(handler().handleMessage(
      { action: 'unknown' } as unknown as Parameters<BackgroundMessageHandler['handleMessage']>[0],
      {},
      vi.fn(),
    )).resolves.toBe(false);
  });

  it('clears storage and notifies transcript and calendar consumers', async () => {
    const respond = vi.fn();
    await handler().handleMessage({ action: 'clear' }, {}, respond);

    expect(dependencies.storage.clear).toHaveBeenCalled();
    expect(sendMessage).toHaveBeenCalledWith({ action: 'transcripts-updated', data: undefined });
    expect(sendMessage).toHaveBeenCalledWith({ action: 'days-with-messages', data: ['2026-09-01'] });
    expect(respond).toHaveBeenCalledWith({ success: true });
  });

  it('persists and incrementally broadcasts a transcript update', async () => {
    const data = record();
    const respond = vi.fn();
    await handler().handleMessage({ action: 'addOrUpdateRecords', data }, {}, respond);

    expect(dependencies.storage.put).toHaveBeenCalledWith(data);
    expect(sendMessage).toHaveBeenCalledWith({ action: 'transcripts-updated', data });
    expect(respond).toHaveBeenCalledWith({ success: true });
  });

  it('deletes a day and broadcasts reliable reload signals', async () => {
    const respond = vi.fn();
    await handler().handleMessage({ action: 'delete-records', date: '2026-09-01' }, {}, respond);

    expect(dayOf(dependencies.storage.deleteDay)).toBe('2026-09-01');
    expect(localSet).toHaveBeenCalledWith(expect.objectContaining({ _recordsDeletedDate: '2026-09-01' }));
    expect(sendMessage).toHaveBeenCalledWith({ action: 'records-deleted', date: '2026-09-01' });
    expect(respond).toHaveBeenCalledWith({ success: true });
  });

  it('restores a selected date and requests navigation to it', async () => {
    const respond = vi.fn();
    const data = [record()];
    await handler().handleMessage({ action: 'restoreRecords', data, date: '2026-09-01' }, {}, respond);
    await vi.advanceTimersByTimeAsync(500);

    expect(dayOf(dependencies.storage.replaceDay)).toBe('2026-09-01');
    expect(dependencies.storage.replaceDay).toHaveBeenCalledWith(expect.anything(), data);
    expect(sendMessage).toHaveBeenCalledWith({ action: 'transcripts-updated', data: undefined });
    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ action: 'jump-to-date' }));
    expect(respond).toHaveBeenCalledWith({ success: true });
  });

  it('leaves the side panel on its day when asked to', async () => {
    await handler().handleMessage(
      { action: 'restoreRecords', data: [record()], date: '2026-09-01', keepView: true }, {}, vi.fn());
    await vi.advanceTimersByTimeAsync(500);

    expect(sendMessage).toHaveBeenCalledWith({ action: 'transcripts-updated', data: undefined });
    expect(sendMessage).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'jump-to-date' }));
  });

  it('imports by adding lines, or by replacing only the days in the file', async () => {
    const data = [record('a'), record('b')];
    await handler().handleMessage({ action: 'import-records', data, mode: 'merge' }, {}, vi.fn());
    expect(dependencies.storage.putMany).toHaveBeenCalledWith(data);
    expect(dependencies.storage.replaceDay).not.toHaveBeenCalled();

    await handler().handleMessage({ action: 'import-records', data, mode: 'replace' }, {}, vi.fn());
    expect(dependencies.storage.replaceDay).toHaveBeenCalledOnce();
    expect(dayOf(dependencies.storage.replaceDay)).toBe('2026-09-01');
    expect(dependencies.storage.replaceAll).not.toHaveBeenCalled();
  });

  it('delegates language and drive-sync messages to their dedicated services', async () => {
    const respond = vi.fn();
    await handler().handleMessage({ action: 'languageChanged', languageCode: 'ja' }, {}, respond);
    await handler().handleMessage({ action: 'sync-to-google-drive', date: '2026-09-01' }, {}, respond);

    expect(dependencies.broadcastLanguageChange).toHaveBeenCalledWith('ja');
    expect(dependencies.handleSyncRequest).toHaveBeenCalledWith(
      { action: 'sync-to-google-drive', date: '2026-09-01' },
      respond,
    );
  });

  it('turns storage failures into a safe response', async () => {
    dependencies.storage.put.mockRejectedValue(new Error('storage unavailable'));
    const respond = vi.fn();

    await handler().handleMessage({ action: 'addOrUpdateRecords', data: record() }, {}, respond);

    expect(respond).toHaveBeenCalledWith({ success: false, error: 'Failed to process request' });
  });
});
