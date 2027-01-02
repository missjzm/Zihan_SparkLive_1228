import { useEffect, useRef, useState } from 'react';
import { subscribeScreenSync, type GuessEvent } from '../utils/screenSync';
import {
  controlGuess, errorText, getActiveGuess, getGuessStage, submitGuess,
  type GuessAction, type GuessControlPayload, type GuessSnapshot, type Joined,
} from './apiClient';

type Pulse = Extract<GuessEvent, { type: 'GUESS_SUBMISSION' }>;
interface Feed {
  snapshot: GuessSnapshot | null;
  pulseSeq: number;
  latestSubmission: Pulse['submission'] | null;
  error: string;
}

const empty: Feed = { snapshot: null, pulseSeq: 0, latestSubmission: null, error: '' };

function applyPulse(feed: Feed, event: Pulse, limit: number): Feed {
  const s = feed.snapshot;
  if (!s || s.stageUid !== event.stageUid || s.phase !== 'collecting' || s.endsAt !== event.endsAt) return feed;
  const { totalSubmissions, uniquePlayers, bars, submission } = event;
  if (s.recentFeed.some((item) => item.id === submission.id)) return feed;
  const { proximity: _, ...item } = submission;
  const recentFeed = [item, ...s.recentFeed].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  const counts = totalSubmissions >= s.totalSubmissions ? { totalSubmissions, uniquePlayers, bars } : {};
  return { ...feed, snapshot: { ...s, ...counts, recentFeed },
    pulseSeq: feed.pulseSeq + 1, latestSubmission: submission };
}

function replaceSnapshot(feed: Feed, next: GuessSnapshot): Feed {
  const prev = feed.snapshot;
  if (!prev || prev.stageUid !== next.stageUid) return { ...empty, snapshot: next };
  // The server timestamp advances only on project writes. Submissions within a round
  // are ordered by their committed total, including while a GET or POST is in flight.
  if (prev.updatedAt > next.updatedAt) return feed;
  if (prev.endsAt !== next.endsAt) return { ...empty, snapshot: next };
  if (next.phase !== 'collecting') return { ...feed, error: '', snapshot: next };
  const current = next.totalSubmissions < prev.totalSubmissions ? prev : next;
  const mine = next.mySubmissions.length < prev.mySubmissions.length ? prev.mySubmissions : next.mySubmissions;
  return { ...feed, error: '', snapshot: { ...next, totalSubmissions: current.totalSubmissions,
    uniquePlayers: current.uniquePlayers, bars: current.bars, recentFeed: current.recentFeed, mySubmissions: mine } };
}

// null selects the audience's active stage. An empty uid disables the studio subscription.
function useGuessFeed(projectId: string, uid: string | null, sender = '') {
  const [feed, setFeed] = useState(empty);
  const [retry, setRetry] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    generation.current++;
    setFeed(empty);
    if (!projectId || uid === '') return;
    let sequence = 0;
    let buffer: Pulse[] | null = null;
    const limit = uid ? 20 : 15;
    const reload = async () => {
      const token = ++sequence;
      buffer = [];
      try {
        const data = uid ? await getGuessStage(projectId, uid) : await getActiveGuess(projectId, sender);
        if (sequence !== token) return;
        const events = buffer;
        setFeed((old) => data.hasStage
          ? events.reduce((f, e) => applyPulse(f, e, limit), replaceSnapshot(old, data)) : empty);
      } catch (err) {
        if (sequence === token) setFeed((old) => ({ ...old, error: errorText(err) }));
      } finally {
        if (sequence === token) buffer = null;
      }
    };
    const close = subscribeScreenSync((msg) => {
      if (msg.type === 'ROLLING_FRAME' || msg.projectId !== projectId) return;
      if (msg.type === 'GUESS_SUBMISSION' && (!uid || uid === msg.stageUid)) {
        buffer?.push(msg);
        setFeed((old) => applyPulse(old, msg, limit));
      }
      if (msg.type === 'GUESS_STATE' && uid === msg.stageUid) {
        sequence++;
        buffer = null;
        setFeed((old) => replaceSnapshot(old, msg));
      }
      if (msg.type === 'GUESS_STATE' && !uid) void reload();
      if (msg.type === 'PROJECT_UPDATED' && !['guess', 'join', 'active'].includes(msg.source)) void reload();
    }, reload, projectId);
    const refreshVisible = () => { if (!document.hidden) void reload(); };
    document.addEventListener('visibilitychange', refreshVisible);
    void reload();
    return () => {
      sequence++;
      generation.current++;
      document.removeEventListener('visibilitychange', refreshVisible);
      close();
    };
  }, [projectId, uid, sender, retry]);

  return { ...feed, setFeed, generation, reload: () => setRetry((n) => n + 1) };
}

export function useGuessStage(projectId: string, stageUid: string) {
  const { setFeed, generation, ...feed } = useGuessFeed(projectId, stageUid);
  const act = async (action: GuessAction, body?: GuessControlPayload) => {
    const run = generation.current;
    const result = await controlGuess(projectId, stageUid, action, body);
    if (run === generation.current) setFeed((old) => replaceSnapshot(old, result.snapshot));
    return result;
  };
  return {
    ...feed, snapshot: feed.snapshot?.stageUid === stageUid ? feed.snapshot : null,
    act,
    start: (body?: GuessControlPayload) => act('start', body),
    close: () => act('close'),
    reveal: (body?: GuessControlPayload) => act('reveal', body),
    reset: () => act('reset'),
    target: (body?: GuessControlPayload) => act('target', body),
  };
}

export function useParticipantGuess(projectId: string, senderId: string) {
  const { setFeed, generation, ...feed } = useGuessFeed(projectId, null, senderId);
  const submit = async (identity: Joined, value: number) => {
    const run = generation.current;
    const current = feed.snapshot;
    if (!current || !senderId) throw new Error('请重新核验签到身份');
    const result = await submitGuess(projectId, current.stageUid, senderId, identity, value);
    if (run !== generation.current) return;
    setFeed((old) => {
      const s = old.snapshot;
      if (!s || s.stageUid !== current.stageUid || s.endsAt !== current.endsAt) return old;
      return { ...old, snapshot: { ...s, mySubmissions: result.mySubmissions } };
    });
    return result;
  };
  return { ...feed, submit };
}
