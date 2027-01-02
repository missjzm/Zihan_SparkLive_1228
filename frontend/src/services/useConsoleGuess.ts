import { useEffect, useRef, useState } from 'react';
import type { ProjectLiveRuntimeState } from '../types/studio';
import { errorText, type GuessAction, type GuessControlPayload } from './apiClient';
import { useServerOffset } from '../games/liveClocks';
import { useGuessStage } from './useGuess';

type Commit = (
  change: (prev: ProjectLiveRuntimeState) => ProjectLiveRuntimeState,
  updatedAt: number, revision: string
) => void;

export function useConsoleGuess(projectId: string, uid: string, flush: () => Promise<void>, commit: Commit) {
  const stage = useGuessStage(projectId, uid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  const run = async (action: GuessAction, body?: GuessControlPayload) => {
    if (!uid || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await flush();
      const result = await stage.act(action, body);
      commit((live) => ({
        ...live, guessStateByStage: { ...live.guessStateByStage, [uid]: result.guessState },
      }), result.updatedAt, result.revision);
    } catch (err) {
      setError(errorText(err));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const offset = useServerOffset(stage.snapshot?.serverNow);
  const deadline = stage.snapshot?.phase === 'collecting' ? stage.snapshot.endsAt : null;
  const close = useRef(run);
  useEffect(() => { close.current = run; });
  useEffect(() => {
    setError('');
    if (!deadline) return;
    const timer = window.setTimeout(() => void close.current('close'), Math.max(0, deadline - Date.now() - offset));
    return () => window.clearTimeout(timer);
  }, [uid, deadline, offset]);

  return { ...stage, busy, error: error || stage.error, run };
}
