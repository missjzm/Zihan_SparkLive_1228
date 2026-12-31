import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, bindStudioAccount, errorText, fetchCurrentUser, logoutAccount, type Account } from './apiClient';

export function useAccount(enabled = true) {
  const [user, setUser] = useState<Account | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);

  const accept = useCallback((account: Account | null) => {
    generation.current++;
    bindStudioAccount(account);
    setUser(account);
    setError('');
    setChecking(false);
  }, []);

  const refresh = useCallback(async () => {
    const seq = ++generation.current;
    try {
      const account = await fetchCurrentUser();
      if (seq === generation.current) accept(account);
    } catch (err) {
      if (seq !== generation.current) return;
      if (err instanceof ApiError && err.status === 401) accept(null);
      else {
        setChecking(false);
        setError(errorText(err));
      }
    }
  }, [accept]);

  useEffect(() => {
    if (!enabled) return;
    const expire = () => accept(null);
    const onFocus = () => void refresh();
    void refresh();
    window.addEventListener('sparklive:expired', expire);
    window.addEventListener('focus', onFocus);
    return () => {
      generation.current++;
      window.removeEventListener('sparklive:expired', expire);
      window.removeEventListener('focus', onFocus);
    };
  }, [accept, enabled, refresh]);

  const signOut = async () => {
    try {
      await logoutAccount();
      accept(null);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return { user, checking, error, accept, refresh, signOut };
}
