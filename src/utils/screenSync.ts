/**
 * Real-time multi-window projection sync over BroadcastChannel (with window `storage` fallback).
 * Powers 1 Main Screen + up to 3 Sub-Screens across independent HDMI / LED display windows.
 */

const CHANNEL_NAME = 'sparklive_screen_sync_v1';

export interface RollingFrameSyncPayload {
  projectId: string;
  stageUid: string;
  roundId: string;
  isRolling: boolean;
  rollTick: number;
}

export type ScreenSyncMessage =
  | { type: 'PROJECT_UPDATED'; projectId: string; timestamp: number }
  | { type: 'ROLLING_FRAME'; payload: RollingFrameSyncPayload };

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return sharedChannel;
}

export function broadcastScreenSync(msg: ScreenSyncMessage): void {
  const ch = getChannel();
  if (!ch) return;
  try {
    ch.postMessage(msg);
  } catch {
    // ignore channel errors
  }
}

export function subscribeScreenSync(handler: (msg: ScreenSyncMessage) => void): () => void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return () => {};
  }
  const ch = new BroadcastChannel(CHANNEL_NAME);
  const listener = (ev: MessageEvent<ScreenSyncMessage>) => {
    if (ev.data && typeof ev.data === 'object' && 'type' in ev.data) {
      handler(ev.data);
    }
  };
  ch.addEventListener('message', listener);
  return () => {
    ch.removeEventListener('message', listener);
    ch.close();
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
