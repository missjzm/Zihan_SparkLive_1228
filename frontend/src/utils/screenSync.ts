import { apiUrl, json, sourceId, type DanmakuMessage, type RedPacketSnapshot, type RaceSnapshot, type RaceBoard, type GuessSnapshot, type GuessFeedItem } from '../services/apiClient';

export interface RollingFrameSyncPayload {
  projectId: string;
  stageUid: string;
  roundId: string;
  isRolling: boolean;
  rollTick: number;
  startedAt: number;
  intervalMs: number;
}

export type DanmakuEvent = { projectId: string; sourceId?: string } & (
  | { type: 'DANMAKU_NEW' | 'DANMAKU_PENDING' | 'DANMAKU_UPDATED'; message: DanmakuMessage; action?: string }
  | { type: 'DANMAKU_REMOVED'; messageId: string; status: DanmakuMessage['status'] }
  | { type: 'DANMAKU_CLEARED' }
);

export type GuessEvent = { projectId: string; sourceId?: string | null } & (
  | ({ type: 'GUESS_STATE' } & GuessSnapshot)
  | { type: 'GUESS_SUBMISSION'; stageUid: string; endsAt: number; totalSubmissions: number;
      uniquePlayers: number; bars: number[]; submission: GuessFeedItem & { proximity: number } }
);

export type RaceEvent = { projectId: string; sourceId?: string | null } & (
  | ({ type: 'RACE_STATE' } & RaceSnapshot)
  | ({ type: 'RACE_TICK'; stageUid: string; goAt: number; serverNow: number; leadChanged: boolean } & RaceBoard)
);

export type ScreenSyncMessage =
  | ({ type: 'REDPACKET_TICK'; projectId: string } & RedPacketSnapshot)
  | ({ type: 'REDPACKET_STATE'; projectId: string } & RedPacketSnapshot)
  | RaceEvent
  | GuessEvent
  | DanmakuEvent
  | { type: 'PROJECT_UPDATED'; projectId?: string; sourceId?: string; source: string }
  | { type: 'ROLLING_FRAME'; payload: RollingFrameSyncPayload };

// Keep at most one pending control change while a POST is in flight. Stops must arrive last.
const pending = new Map<string, RollingFrameSyncPayload>();
let sending = false;

export async function broadcastScreenSync(msg: Extract<ScreenSyncMessage, { type: 'ROLLING_FRAME' }>) {
  pending.set(msg.payload.projectId, msg.payload);
  if (sending) return;
  sending = true;
  try {
    while (pending.size > 0) {
      const next = pending.entries().next().value;
      if (!next) break;
      const [id, frame] = next;
      pending.delete(id);
      try {
        await json('/realtime/rolling-frame', { ...frame, sourceId });
      } catch (err) {
        console.warn('滚屏同步失败', err);
      }
    }
  } finally {
    sending = false;
  }
}

interface Subscription {
  handler: (msg: ScreenSyncMessage) => void;
  reconnect: () => void;
}

const streams = new Map<string, { events: EventSource; listeners: Set<Subscription> }>();

function openStream(url: string) {
  const events = new EventSource(url, { withCredentials: true });
  const listeners = new Set<Subscription>();
  let opened = false;
  events.onopen = () => {
    if (opened) listeners.forEach((sub) => sub.reconnect());
    opened = true;
  };
  events.onerror = () => {
    // EventSource hides HTTP status. A closed private stream needs a normal request to detect 401.
    if (events.readyState === EventSource.CLOSED) listeners.forEach((sub) => sub.reconnect());
  };
  events.onmessage = (event) => {
    const message: ScreenSyncMessage = JSON.parse(event.data);
    if (message.type === 'PROJECT_UPDATED' && message.sourceId === sourceId) return;
    if (message.type === 'ROLLING_FRAME') {
      message.payload.startedAt ??= Date.now();
      message.payload.intervalMs ??= 75;
    }
    listeners.forEach((sub) => sub.handler(message));
  };
  return { events, listeners };
}

export function subscribeScreenSync(
  handler: Subscription['handler'],
  reconnect: () => void,
  projectId?: string,
  channel = projectId ? 'public' : 'workspace'
): () => void {
  const query = new URLSearchParams({ channel });
  if (projectId) query.set('project_id', projectId);
  const url = apiUrl('/realtime/events?' + query);
  const stream = streams.get(url) ?? openStream(url);
  streams.set(url, stream);
  const subscription = { handler, reconnect };
  stream.listeners.add(subscription);
  return () => {
    stream.listeners.delete(subscription);
    if (!stream.listeners.size) {
      stream.events.close();
      streams.delete(url);
    }
  };
}

export function buildDisplayScreenUrl(projectId: string, screenId: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('display', projectId);
  url.searchParams.set('screen', screenId);
  return url.toString();
}

/**
 * Opens (or focuses if already open) an independent borderless browser window
 * ready to be dragged onto an external projector or stage LED display.
 */
export function openIndependentScreenWindow(projectId: string, screenId: string): void {
  const targetUrl = buildDisplayScreenUrl(projectId, screenId);
  const windowName = `sparklive_display_${projectId}_${screenId}`.replace(/[^a-zA-Z0-9_]/g, '_');
  window.open(
    targetUrl,
    windowName,
    'popup=yes,width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
  );
}
