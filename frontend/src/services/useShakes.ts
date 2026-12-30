import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, errorText, sendShakes, type Joined, type RacePersonal, type RaceSnapshot } from './apiClient';

type MotionClass = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };

export function useMotionPermission() {
  const motion = window.DeviceMotionEvent as MotionClass | undefined;
  const [permission, change] = useState(!motion ? 'unsupported' : motion.requestPermission ? 'prompt' : 'granted');
  const ask = async () => {
    try { change(await motion?.requestPermission?.() === 'granted' ? 'granted' : 'denied'); }
    catch { change('denied'); }
  };
  return { permission, ask };
}

export function useMotion(enabled: boolean, boost: () => void) {
  const fire = useRef(boost);
  useEffect(() => { fire.current = boost; });
  useEffect(() => {
    if (!enabled) return;
    let last = -Infinity;
    let previous: number[] | undefined;
    const onMotion = (e: DeviceMotionEvent) => {
      if (document.hidden) return;
      const a = e.accelerationIncludingGravity ?? e.acceleration;
      if (!a) return;
      const sample = [a.x ?? 0, a.y ?? 0, a.z ?? 0];
      const before = previous;
      previous = sample;
      if (!before || e.timeStamp - last < 70) return;
      if (Math.hypot(...sample.map((v, i) => v - before[i])) < 9) return;
      last = e.timeStamp;
      fire.current();
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [enabled]);
}

interface BatchProps {
  projectId: string;
  identity: Joined;
  snapshot: RaceSnapshot;
  offset: number;
  acknowledge: (uid: string, goAt: number, result: RacePersonal) => void;
  reload: () => void;
}

export function useShakes({ projectId, identity, snapshot, offset, acknowledge, reload }: BatchProps) {
  const { stageUid, goAt = 0, endsAt = 0, phase, isCurrentStage } = snapshot;
  const queue = useRef({ count: 0, score: snapshot.myEntry?.score ?? 0, busy: false, pending: 0 });
  const [score, display] = useState(queue.current.score);
  const [error, warn] = useState('');
  const active = phase === 'racing' && isCurrentStage;
  const flush = useCallback(async () => {
    const batch = queue.current;
    if (!active || !batch.count || batch.busy || Date.now() + offset >= endsAt) return;
    batch.busy = true;
    // Keep the same packet on retry. Taps while awaiting its ACK belong to the next packet.
    batch.pending ||= Math.min(20, batch.count);
    const delta = batch.pending;
    try {
      const result = await sendShakes(projectId, stageUid, identity, delta, goAt, batch.score);
      batch.pending = 0;
      batch.count -= delta;
      batch.score = result.myEntry?.score ?? 0;
      display(batch.score + batch.count);
      acknowledge(stageUid, goAt, result);
      warn('');
    } catch (e) {
      warn(errorText(e));
      if (e instanceof ApiError && e.status === 400) reload();
    } finally {
      batch.busy = false;
    }
  }, [projectId, stageUid, identity, goAt, active, endsAt, offset, acknowledge, reload]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(flush, 280);
    const last = window.setTimeout(flush, Math.max(0, endsAt - Date.now() - offset - 160));
    const onHide = () => { if (document.hidden) void flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(last);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [active, flush, endsAt, offset]);
  const enqueue = () => {
    const now = Date.now() + offset;
    if (!active || now < goAt || now >= endsAt) return false;
    queue.current.count++;
    display(queue.current.score + queue.current.count);
    if (endsAt - now < 160) void flush();
    return true;
  };
  return { score, error, enqueue };
}
