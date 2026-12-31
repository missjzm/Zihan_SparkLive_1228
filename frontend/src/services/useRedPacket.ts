import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProjectLiveRuntimeState } from '../types/studio';
import { subscribeScreenSync } from '../utils/screenSync';
import { controlRedPacket, errorText, getRedPacket, type PacketAction, type RedPacketSnapshot } from './apiClient';

type Snapshot = RedPacketSnapshot;

function merge(old: Snapshot | null, next: Snapshot): Snapshot {
  if (!old || old.stageUid !== next.stageUid) return next;
  if (old.updatedAt > next.updatedAt) return old;
  const same = next.currentRound.id === old.currentRound.id && next.goAt === old.goAt;
  if (!same || next.phase === 'idle') return next;
  if (next.myRoundCount !== undefined && next.totalGrabbedCount >= old.totalGrabbedCount) return next;
  // A public event never carries private totals. An earlier HTTP receipt can trail a newer tick.
  const latest = next.totalGrabbedCount >= old.totalGrabbedCount ? next : old;
  const mine = (next.myRoundCount ?? -1) >= (old.myRoundCount ?? -1) ? next : old;
  const { myRoundCents, myRoundCount, myTotalCents, myTotalCount } = mine;
  return { ...latest, myRoundCents, myRoundCount, myTotalCents, myTotalCount };
}

export function useRedPacket(id: string, uid: string, sender = '') {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const refresh = useRef(() => {});
  const reload = useCallback(() => refresh.current(), []);
  const accept = useCallback((value: Snapshot) => {
    setSnapshot(old => merge(old, value));
    setError('');
  }, []);
  useEffect(() => {
    setSnapshot(null);
    setError('');
    if (!id || !uid) return;
    let sequence = 0;
    const read = async () => {
      const token = ++sequence;
      try {
        const data = await getRedPacket(id, uid, sender);
        if (sequence === token) accept(data);
      } catch (err) {
        if (sequence === token) setError(errorText(err));
      }
    };
    refresh.current = read;
    const close = subscribeScreenSync(msg => {
      if (msg.type === 'PROJECT_UPDATED' && msg.projectId === id && ['workspace', 'update'].includes(msg.source)) {
        void read();
      }
      if (msg.type !== 'REDPACKET_STATE' && msg.type !== 'REDPACKET_TICK') return;
      if (msg.projectId !== id || msg.stageUid !== uid) return;
      accept(msg);
      if (sender && msg.type === 'REDPACKET_STATE') void read();
    }, read, id);
    const resume = () => { if (!document.hidden) void read(); };
    document.addEventListener('visibilitychange', resume);
    void read();
    return () => {
      sequence++;
      close();
      refresh.current = () => {};
      document.removeEventListener('visibilitychange', resume);
    };
  }, [id, uid, sender, accept]);

  const end = snapshot?.phase === 'raining' ? snapshot.endsAt : null;
  const serverNow = snapshot?.serverNow;
  useEffect(() => {
    if (!end || !serverNow) return;
    const timer = window.setTimeout(reload, Math.max(0, end - serverNow) + 500);
    return () => window.clearTimeout(timer);
  }, [end, serverNow, reload]);
  return { snapshot: snapshot?.stageUid === uid ? snapshot : null, error, reload, accept };
}

type Commit = (edit: (prev: ProjectLiveRuntimeState) => ProjectLiveRuntimeState,
  updatedAt: number, revision: string) => void;

export function useConsoleRedPacket(id: string, uid: string, flush: () => Promise<void>, commit: Commit) {
  const feed = useRedPacket(id, uid);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const stage = useRef(uid);
  useEffect(() => { stage.current = uid; setError(''); }, [uid]);

  const run = async (action: PacketAction, options = {}) => {
    if (pending.current || !uid) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await flush();
      const result = await controlRedPacket(id, uid, action, options);
      if (stage.current === uid) feed.accept(result.snapshot);
      commit(live => ({
        ...live, redPacketStateByStage: { ...live.redPacketStateByStage, [uid]: result.redPacketState },
      }), result.updatedAt, result.revision);
    } catch (err) {
      if (stage.current === uid) setError(errorText(err));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return {
    ...feed, busy, error: error || feed.error, reload: () => { setError(''); feed.reload(); },
    start: () => run('start'), stop: () => run('stop'), reset: () => run('reset'),
    nextRound: (autoStart = false) => run('next-round', { autoStart }),
    selectRound: (roundIndex: number) => run('select-round', { roundIndex }),
  };
}
