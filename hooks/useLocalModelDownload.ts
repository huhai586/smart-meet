import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadLocalModel, localModelState, type LocalModelState } from '~utils/ai/local-language-model';

/** While Chrome downloads the model on its own (started elsewhere), check this often whether it is done. */
const CHROME_DOWNLOAD_POLL_MS = 3000;

/**
 * The built-in model's state on this device, and its download: started by the user's click (Chrome
 * requires one), with progress, and cancellable.
 */
export const useLocalModelDownload = (onFailed: () => void) => {
  const [state, setState] = useState<LocalModelState | null>(null);
  /** 0–1 while a download started here is running; null otherwise. */
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    localModelState().then(setState);
  }, []);

  useEffect(() => {
    refresh();
    return () => abort.current?.abort();
  }, [refresh]);

  useEffect(() => {
    if (state !== 'downloading' || progress !== null) return;
    const timer = setInterval(refresh, CHROME_DOWNLOAD_POLL_MS);
    return () => clearInterval(timer);
  }, [state, progress, refresh]);

  const download = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    try {
      await downloadLocalModel(setProgress, controller.signal);
    } catch {
      if (!controller.signal.aborted) onFailed();
    } finally {
      abort.current = null;
      setProgress(null);
      refresh();
    }
  };

  const cancel = () => abort.current?.abort();

  return { state, progress, download, cancel };
};

export default useLocalModelDownload;
