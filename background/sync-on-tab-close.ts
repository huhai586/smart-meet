/**
 * Backs a meeting up to Google Drive when its tab is closed without leaving the call first (leaving is
 * handled by sync-on-leave).
 *
 * The tabs with captions that are not backed up yet are kept in chrome.storage.session: the service worker
 * is stopped when idle and would forget them.
 */
import dayjs from 'dayjs';
import { getConfigValue } from '~utils/appConfig';
import { autoSyncService } from './auto-sync-service';

const UNSYNCED_TABS_KEY = 'unsyncedMeetTabs';
/** The page sends its last captions while it closes; give them time to be stored. */
const LAST_CAPTIONS_MS = 1000;

let unsyncedTabs: Promise<Set<number>> | undefined;

const loadTabs = (): Promise<Set<number>> =>
  (unsyncedTabs ??= chrome.storage.session
    .get(UNSYNCED_TABS_KEY)
    .then((stored) => new Set((stored[UNSYNCED_TABS_KEY] as number[] | undefined) ?? [])));

const saveTabs = (tabs: Set<number>): Promise<void> => chrome.storage.session.set({ [UNSYNCED_TABS_KEY]: [...tabs] });

/** Called for every caption; only the first one of a tab writes anything. */
export const markUnsynced = async (tabId: number): Promise<void> => {
  const tabs = await loadTabs();
  if (tabs.has(tabId)) return;
  tabs.add(tabId);
  await saveTabs(tabs);
};

/** Forgets the tab; false when it had nothing to back up. */
export const takeUnsynced = async (tabId: number): Promise<boolean> => {
  const tabs = await loadTabs();
  if (!tabs.delete(tabId)) return false;
  await saveTabs(tabs);
  return true;
};

const syncClosedTab = async (tabId: number): Promise<void> => {
  if (!(await takeUnsynced(tabId))) return;
  if (!(await getConfigValue('autoSyncOnLeave'))) return;
  await new Promise((resolve) => setTimeout(resolve, LAST_CAPTIONS_MS));
  await autoSyncService.autoSync(dayjs().format('YYYY-MM-DD'));
};

export const initTabCloseSync = (): void => {
  chrome.tabs.onRemoved.addListener((tabId) => {
    syncClosedTab(tabId).catch((error) => console.error('Failed to back up the closed meeting', error));
  });
};
