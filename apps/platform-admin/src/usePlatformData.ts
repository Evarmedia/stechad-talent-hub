import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { isAuthorizationChange } from './authorizationChange';

// One list from the platform API. The last answer stays while it loads again or fails;
// `fresh` says whether that answer belongs to these params, or to the filter or page before.
export function usePlatformData<T>(path: string, params: Record<string, string | number>, onAuthorizationChanged: () => void) {
  const key = JSON.stringify(params);
  const [answer, setAnswer] = useState<{ key: string; data: T } | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [version, setVersion] = useState(0);
  const sequence = useRef(0);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    void api.get(path, JSON.parse(key)).then(response => { if (request === sequence.current) setAnswer({ key, data: response.data }); })
      .catch(cause => { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); })
      .finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [path, key, version, onAuthorizationChanged]);
  return { data: answer?.data ?? null, fresh: answer?.key === key, loading, error, reload: useCallback(() => setVersion(value => value + 1), []) };
}
