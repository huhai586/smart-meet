import { useEffect, useRef, useState, useCallback } from "react";
import dayjs from 'dayjs';
import { useDateContext } from '../contexts/DateContext';
import getMeetingCaptions from '../utils/getCaptions';
import type { Transcript } from '~shared/transcripts/types';
import { upsertTranscript } from '~shared/transcripts/upsert-transcript';

export type { Transcript };

const useTranscripts = (): [Transcript[], React.Dispatch<React.SetStateAction<Transcript[]>>] => {
    const [currentDayTranscripts, setCurrentDayTranscripts] = useState<Transcript[]>([]);
    const { selectedDate } = useDateContext();
    /** The load in progress, with the lines that arrive while it reads: its result may miss them. */
    const pendingLoad = useRef<{ live: Transcript[] } | null>(null);

    /** Shows what is stored now. Lines that are gone from storage (deleted, replaced) disappear. */
    const loadContent = useCallback(async () => {
        const load: { live: Transcript[] } = { live: [] };
        pendingLoad.current = load;
        try {
            const stored = await getMeetingCaptions(selectedDate);
            if (pendingLoad.current !== load) return; // another day or a newer load took over
            setCurrentDayTranscripts(load.live.reduce(upsertTranscript, stored));
        } catch (error) {
            console.error('Failed to load the transcripts', error);
        } finally {
            if (pendingLoad.current === load) pendingLoad.current = null;
        }
    }, [selectedDate]);

    useEffect(() => {
        loadContent();
    }, [loadContent]);

    useEffect(() => {
        const handleUpdate = (message: { action: string; data?: Transcript; date?: string }) => {
            if (message.action === 'records-deleted') {
                loadContent();
                return;
            }

            if (message.action !== 'transcripts-updated') return;

            const record = message.data;
            if (record) {
                // Said today while an earlier day is on screen
                if (!dayjs(record.timestamp).isSame(selectedDate, 'day')) return;
                // 增量更新：直接在内存中修改 React State，无需重新读取数据库
                pendingLoad.current?.live.push(record);
                setCurrentDayTranscripts(prev => upsertTranscript(prev, record));
            } else {
                // 没有携带数据（clear/restore 等操作） → 回退全量读取
                loadContent();
            }
        };
        chrome.runtime.onMessage.addListener(handleUpdate);

        // Reliable fallback: watch chrome.storage for delete signals.
        // chrome.runtime.sendMessage from background can miss the sidepanel;
        // storage.onChanged is guaranteed delivered to every open extension context.
        const handleStorageChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
            if (area === 'local' && '_recordsDeletedAt' in changes) {
                loadContent();
            }
        };
        chrome.storage.onChanged.addListener(handleStorageChange);

        return () => {
            chrome.runtime.onMessage.removeListener(handleUpdate);
            chrome.storage.onChanged.removeListener(handleStorageChange);
        };
    }, [loadContent, selectedDate]);

    return [currentDayTranscripts, setCurrentDayTranscripts];
};

export default useTranscripts;
