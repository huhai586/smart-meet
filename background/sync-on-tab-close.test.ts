import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { autoSync, config } = vi.hoisted(() => ({ autoSync: vi.fn(), config: { autoSyncOnLeave: true } }));
vi.mock('./auto-sync-service', () => ({ autoSyncService: { autoSync } }));
vi.mock('~utils/appConfig', () => ({ getConfigValue: async (key: 'autoSyncOnLeave') => config[key] }));

let session: Record<string, unknown>;
let sessionSet: ReturnType<typeof vi.fn>;
let closeTab: (tabId: number) => void;

/** A service worker that has just started: nothing in memory, only what is in session storage. */
const startWorker = async () => {
  vi.resetModules();
  const worker = await import('./sync-on-tab-close');
  worker.initTabCloseSync();
  return worker;
};
const close = async (tabId: number) => {
  closeTab(tabId);
  await vi.advanceTimersByTimeAsync(2000);
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 8, 1, 10) });
  autoSync.mockReset();
  config.autoSyncOnLeave = true;
  session = {};
  sessionSet = vi.fn(async (values: object) => { Object.assign(session, structuredClone(values)); });
  vi.stubGlobal('chrome', {
    storage: { session: { get: async () => session, set: sessionSet } },
    tabs: { onRemoved: { addListener: (listener: typeof closeTab) => { closeTab = listener; } } },
  });
});
afterEach(() => { vi.useRealTimers(); });

it('backs up a closed meeting, also when the service worker was stopped in between', async () => {
  await (await startWorker()).markUnsynced(7);
  await startWorker();
  await close(7);
  expect(autoSync.mock.calls).toEqual([['2026-09-01']]);
});

it('writes once however many captions a tab has', async () => {
  const { markUnsynced } = await startWorker();
  await Promise.all([markUnsynced(7), markUnsynced(7)]);
  await markUnsynced(7);
  expect(sessionSet).toHaveBeenCalledTimes(1);
});

it('leaves other tabs, and meetings already backed up on leaving, alone', async () => {
  const { markUnsynced, takeUnsynced } = await startWorker();
  await markUnsynced(7);
  await close(8);
  await takeUnsynced(7);
  await close(7);
  expect(autoSync).not.toHaveBeenCalled();
});

it('does nothing when the automatic backup is off', async () => {
  config.autoSyncOnLeave = false;
  await (await startWorker()).markUnsynced(7);
  await close(7);
  expect(autoSync).not.toHaveBeenCalled();
});
