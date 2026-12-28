import { apiUrl, json, sourceId } from '../services/apiClient';

export interface RollingFrameSyncPayload {
  projectId: string;
  stageUid: string;
  roundId: string;
  isRolling: boolean;
  rollTick: number;
}

export type ScreenSyncMessage =
  | { type: 'PROJECT_UPDATED'; projectId?: string; sourceId?: string; source: string }
  | { type: 'ROLLING_FRAME'; payload: RollingFrameSyncPayload };

// Keep at most one pending tick while a POST is in flight. Stops must arrive last.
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

export function subscribeScreenSync(
  handler: (msg: ScreenSyncMessage) => void,
  onOpen: () => void,
  projectId?: string
): () => void {
  const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : '';
  const events = new EventSource(apiUrl('/realtime/stream' + query));
  // Native EventSource reconnects with the server's retry interval. Refresh missed changes on open.
  events.onopen = onOpen;
  events.onmessage = (event) => {
    const message: ScreenSyncMessage = JSON.parse(event.data);
    if (message.type === 'PROJECT_UPDATED' && message.sourceId === sourceId) return;
    handler(message);
  };
  return () => events.close();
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
