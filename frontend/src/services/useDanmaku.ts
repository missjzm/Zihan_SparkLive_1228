import { useEffect, useState } from 'react';
import { errorText, getDanmaku, type DanmakuHistory, type DanmakuMessage } from './apiClient';
import { subscribeScreenSync, type DanmakuEvent } from '../utils/screenSync';

interface Feed {
  approved: DanmakuMessage[];
  pending: DanmakuMessage[];
  stats: DanmakuHistory['stats'];
  error: string;
  ready: boolean;
}

const empty: Feed = {
  approved: [], pending: [], stats: { total: 0, approved: 0, pending: 0 }, error: '', ready: false,
};

function withPin(items: DanmakuMessage[], pin: DanmakuMessage | null) {
  const rest = items.filter((item) => item.id !== pin?.id).map((item) =>
    item.pinned ? { ...item, pinned: false } : item
  );
  return (pin ? [pin, ...rest] : rest).slice(0, 80);
}

function fromHistory(history: DanmakuHistory, pending?: DanmakuHistory): Feed {
  return {
    ...empty, ready: true, approved: withPin(history.items, history.pinned),
    stats: history.stats, pending: pending?.items ?? [],
  };
}

function applyEvent(feed: Feed, event: DanmakuEvent): Feed {
  if (event.type === 'DANMAKU_CLEARED') return { ...empty, ready: true };
  const { approved, pending } = feed;
  const stats = { ...feed.stats };
  if (event.type === 'DANMAKU_REMOVED') {
    const key = event.status;
    if (!feed[key].some((m) => m.id === event.messageId) && feed[key].length >= stats[key]) return feed;
    stats[key] = Math.max(0, stats[key] - 1);
    stats.total = stats.pending + stats.approved;
    return { ...feed, stats, [key]: feed[key].filter((m) => m.id !== event.messageId) };
  }

  const item = event.message;
  const existing = approved.find((m) => m.id === item.id);
  if (event.type === 'DANMAKU_UPDATED') {
    if (item.pinned) return { ...feed, approved: withPin(approved, item) };
    const items = approved.map((m) => m.id === item.id ? item : m);
    return { ...feed, approved: items.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt) };
  }
  if (event.type === 'DANMAKU_PENDING') {
    if (existing || pending.some((m) => m.id === item.id)) return feed;
    stats.pending++;
    stats.total++;
    return { ...feed, stats, pending: [item, ...pending].slice(0, 200) };
  }
  const remaining = pending.filter((m) => m.id !== item.id);
  if (existing) return { ...feed, pending: remaining };
  if (event.action === 'approve') stats.pending = Math.max(0, stats.pending - 1);
  stats.approved++;
  stats.total = stats.approved + stats.pending;
  const pin = approved.find((m) => m.pinned) ?? null;
  return { ...feed, stats, approved: withPin([item, ...approved], pin), pending: remaining };
}

export function useDanmaku(projectId: string, moderator = false) {
  const [feed, setFeed] = useState(empty);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let sequence = 0;
    let buffer: DanmakuEvent[] | null = [];
    const reload = async () => {
      const token = ++sequence;
      buffer = [];
      try {
        const [history, pending] = await Promise.all([
          getDanmaku(projectId), moderator ? getDanmaku(projectId, 'pending', 200) : undefined,
        ]);
        if (token !== sequence) return;
        const snapshot = fromHistory(history, pending);
        setFeed(buffer.reduce(applyEvent, snapshot));
      } catch (err) {
        if (token !== sequence) return;
        setFeed((prev) => ({ ...prev, error: errorText(err) }));
      } finally {
        if (token === sequence) buffer = null;
      }
    };
    const close = subscribeScreenSync((msg) => {
      if (msg.type === 'PROJECT_UPDATED' || msg.type === 'ROLLING_FRAME') return;
      if (msg.type === 'REDPACKET_STATE' || msg.type === 'REDPACKET_TICK') return;
      if (msg.type === 'RACE_STATE' || msg.type === 'RACE_TICK') return;
      if (msg.type === 'GUESS_STATE' || msg.type === 'GUESS_SUBMISSION' || msg.projectId !== projectId) return;
      if (buffer) buffer.push(msg);
      else setFeed((state) => applyEvent(state, msg));
    }, reload, projectId, moderator ? 'moderator' : 'public');
    queueMicrotask(() => { if (!sequence) void reload(); });
    return () => {
      sequence++;
      close();
    };
  }, [projectId, moderator, attempt]);

  return { ...feed, reload: () => retry((n) => n + 1) };
}
