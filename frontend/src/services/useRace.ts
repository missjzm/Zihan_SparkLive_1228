import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeScreenSync, type RaceEvent } from '../utils/screenSync';
import { controlRace, errorText, getRace, type RaceAction, type RacePersonal, type RaceSnapshot } from './apiClient';
import type { ProjectLiveRuntimeState } from '../types/studio';

type Tick = Extract<RaceEvent, { type: 'RACE_TICK' }>;
interface Feed {
  snapshot: RaceSnapshot | null;
  overtake?: { name: string; sequence: number };
}
const empty: Feed = { snapshot: null };

function applyTick(feed: Feed, tick: Tick, sender: string): Feed {
  const s = feed.snapshot;
  if (!s || s.stageUid !== tick.stageUid || s.phase !== 'racing' || s.goAt !== tick.goAt ||
      s.totalShakes >= tick.totalShakes) return feed;
  const { leaderboard, leaderName, totalRacers, totalShakes } = tick;
  const mine = sender && leaderboard.find(item => item.senderId === sender);
  const entry = mine && mine.score >= (s.myEntry?.score ?? 0) ? mine : s.myEntry;
  const personal = entry ? {
    myEntry: entry, myRank: entry.rank, gapToFirst: Math.max(0, leaderboard[0].score - entry.score),
  } : {};
  return {
    snapshot: { ...s, leaderboard, leaderName, totalRacers, totalShakes, ...personal },
    overtake: tick.leadChanged ? { name: leaderName, sequence: totalShakes } : feed.overtake,
  };
}

function replace(feed: Feed, next: RaceSnapshot): Feed {
  const s = feed.snapshot;
  if (!s || next.stageUid !== s.stageUid || s.updatedAt < next.updatedAt) return { snapshot: next };
  if (s.updatedAt > next.updatedAt || next.totalShakes < s.totalShakes) return feed;
  return { ...feed, snapshot: next };
}

// null tracks the audience's active race. An empty string disables the subscription.
export function useRace(id: string, uid: string | null, sender = '') {
  const [feed, setFeed] = useState<Feed>(empty);
  const [error, setError] = useState('');
  const refresh = useRef(() => {});
  const reload = useCallback(() => refresh.current(), []);
  useEffect(() => {
    setFeed(empty);
    setError('');
    if (!id || uid === '') return;
    let sequence = 0;
    let latest: Tick | undefined;
    const read = async () => {
      const token = ++sequence;
      try {
        const result = await getRace(id, uid, sender);
        if (token !== sequence) return;
        const tick = latest;
        setFeed(old => {
          if (!result.hasStage) return empty;
          const next = replace(old, result);
          return tick ? applyTick(next, tick, sender) : next;
        });
        setError('');
      } catch (e) {
        if (token === sequence) setError(errorText(e));
      }
    };
    refresh.current = read;
    const close = subscribeScreenSync(msg => {
      if (msg.type === 'ROLLING_FRAME' || msg.projectId !== id) return;
      if (msg.type === 'RACE_TICK' && (!uid || msg.stageUid === uid)) {
        latest = msg;
        setFeed(old => applyTick(old, msg, sender));
      }
      if (msg.type === 'RACE_STATE') {
        if (uid === msg.stageUid || (!uid && msg.isCurrentStage && msg.phase !== 'finished')) {
          sequence++;
          setFeed(old => replace(old, msg));
          setError('');
        } else if (!uid) void read();
      }
      if (msg.type === 'PROJECT_UPDATED' && !['race', 'active', 'join', 'guess'].includes(msg.source)) void read();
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
  }, [id, uid, sender]);

  const acknowledge = useCallback((stage: string, goAt: number, result: RacePersonal) => {
    setFeed(old => {
      const s = old.snapshot;
      if (!s || s.stageUid !== stage || s.phase !== 'racing' || s.goAt !== goAt ||
          (s.myEntry?.score ?? 0) > (result.myEntry?.score ?? 0)) return old;
      const { myEntry, myRank, gapToFirst } = result;
      return { ...old, snapshot: { ...s, myEntry, myRank, gapToFirst } };
    });
  }, []);
  const snapshot = uid === null || uid === feed.snapshot?.stageUid ? feed.snapshot : null;
  return { snapshot, overtake: feed.overtake, error, reload, acknowledge, setFeed };
}

type Commit = (change: (prev: ProjectLiveRuntimeState) => ProjectLiveRuntimeState,
  updatedAt: number, revision: string) => void;

export function useConsoleRace(id: string, uid: string, flush: () => Promise<void>, commit: Commit) {
  const feed = useRace(id, uid);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => setError(''), [uid]);
  const run = async (action: RaceAction) => {
    if (!uid || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await flush();
      const result = await controlRace(id, uid, action);
      feed.setFeed(old => old.snapshot?.stageUid === uid ? replace(old, result.snapshot) : old);
      commit(live => ({
        ...live, raceStateByStage: { ...live.raceStateByStage, [uid]: result.raceState },
      }), result.updatedAt, result.revision);
    } catch (err) {
      setError(errorText(err));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return { ...feed, run, busy, error: error || feed.error, reload: () => { setError(''); feed.reload(); } };
}
