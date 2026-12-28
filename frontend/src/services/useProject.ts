import { useEffect, useState } from 'react';
import { subscribeScreenSync, type RollingFrameSyncPayload } from '../utils/screenSync';
import { ApiError, errorText } from './apiClient';

export function useProject<T>(projectId: string, load: (id: string) => Promise<T>) {
  const [project, setProject] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [rollingFrame, setFrame] = useState<RollingFrameSyncPayload | null>(null);

  useEffect(() => {
    let seq = 0;
    const reload = async () => {
      const token = ++seq;
      try {
        const data = await load(projectId);
        if (token !== seq) return;
        setProject(data);
        setError('');
      } catch (err) {
        if (token !== seq) return;
        if (err instanceof ApiError && err.status === 404) setProject(null);
        setError(errorText(err));
      }
    };
    void reload();
    const close = subscribeScreenSync((msg) => {
      if (msg.type === 'PROJECT_UPDATED') void reload();
      else setFrame(msg.payload);
    }, reload, projectId);
    return () => {
      seq++;
      close();
    };
  }, [projectId, load]);
  return { project, rollingFrame, error };
}
