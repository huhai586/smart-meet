/** The side panel shows its spinner while this window event says so. */
export const GLOBAL_LOADING_EVENT = 'global-loading-event';

const setLoading = (loading: boolean) =>
  window.dispatchEvent(new CustomEvent(GLOBAL_LOADING_EVENT, { detail: { loading } }));

export const withGlobalLoading = async <T>(task: () => Promise<T>): Promise<T> => {
  setLoading(true);
  try {
    return await task();
  } finally {
    setLoading(false);
  }
};
