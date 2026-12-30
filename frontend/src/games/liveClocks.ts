import { useEffect, useRef, useState } from 'react';
import type { GuessSnapshot } from '../services/apiClient';
import { broadcastScreenSync, type RollingFrameSyncPayload } from '../utils/screenSync';

type RollControl = Omit<RollingFrameSyncPayload, 'startedAt' | 'rollTick'>;

function tickAt(frame: RollingFrameSyncPayload, now: number) {
  if (!frame.isRolling) return frame.rollTick;
  return frame.rollTick + Math.max(0, Math.floor((now - frame.startedAt) / frame.intervalMs));
}

function transmit(payload: RollingFrameSyncPayload) {
  void broadcastScreenSync({ type: 'ROLLING_FRAME', payload });
}

export function useRollControl({ projectId, stageUid, roundId, isRolling, intervalMs }: RollControl) {
  const last = useRef<RollingFrameSyncPayload | null>(null);
  const [frame, setFrame] = useState<RollingFrameSyncPayload | null>(null);

  useEffect(() => {
    const old = last.current;
    const startedAt = Date.now();
    const sameStage = old?.stageUid === stageUid && old.projectId === projectId;
    if (!sameStage && old?.isRolling) transmit({ ...old, isRolling: false, rollTick: tickAt(old, startedAt) });
    const rolling = isRolling && sameStage;
    const rollTick = sameStage && old.roundId === roundId ? tickAt(old, startedAt) : 0;
    const next = { projectId, stageUid, roundId, isRolling: rolling, startedAt, intervalMs, rollTick };
    last.current = next;
    if (!stageUid || !sameStage || (old.isRolling === rolling && old.roundId === roundId && old.intervalMs === intervalMs)) return;
    transmit(next);
    setFrame(next);
  }, [projectId, stageUid, roundId, isRolling, intervalMs]);

  useEffect(() => () => {
    const old = last.current;
    if (old?.isRolling) transmit({ ...old, isRolling: false, rollTick: tickAt(old, Date.now()) });
  }, []);
  return frame;
}

// Only the lottery cards repaint on ticks. Both windows derive the same index from the start time.
export function useRollTick(frame: RollingFrameSyncPayload | null) {
  const [, repaint] = useState(0);
  useEffect(() => {
    if (!frame?.isRolling) return;
    const timer = window.setInterval(() => repaint((n) => n + 1), frame.intervalMs);
    return () => window.clearInterval(timer);
  }, [frame]);
  return frame ? tickAt(frame, Date.now()) : 0;
}

export function useRemainingSeconds(state: GuessSnapshot) {
  const [, repaint] = useState(0);
  const endsAt = state.phase === 'collecting' ? state.endsAt : null;
  useEffect(() => {
    if (endsAt === null) return;
    let timer: number;
    const tick = () => {
      const ms = endsAt - Date.now();
      repaint((n) => n + 1);
      if (ms > 0) timer = window.setTimeout(tick, (ms - 1) % 1000 + 1);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [endsAt]);
  if (endsAt === null) return state.phase === 'idle' ? state.countdownSec : 0;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

export function formatGuessClock(sec: number) {
  return [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':');
}
