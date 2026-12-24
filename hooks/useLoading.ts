import { useEffect, useState } from 'react';
import { GLOBAL_LOADING_EVENT } from '~utils/global-loading';

const useLoading = (): boolean => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleLoading = (event: Event) => setLoading((event as CustomEvent<{ loading: boolean }>).detail.loading);
    window.addEventListener(GLOBAL_LOADING_EVENT, handleLoading);
    return () => window.removeEventListener(GLOBAL_LOADING_EVENT, handleLoading);
  }, []);

  return loading;
};

export default useLoading;
