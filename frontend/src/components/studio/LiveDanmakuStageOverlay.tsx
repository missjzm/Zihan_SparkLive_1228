import { useLayoutEffect, useRef } from 'react';
import type { DanmakuMessage } from '../../services/apiClient';
import type { DanmakuPosition, DanmakuSpeed } from '../../types/studio';

interface Props {
  messages: DanmakuMessage[];
  position: DanmakuPosition;
  speed: DanmakuSpeed;
  footer: boolean;
}

const tracks = {
  top: [15, 23],
  middle: [38, 46, 54],
  bottom: [82, 90],
  fullscreen: [14, 26, 38, 50, 62, 74],
};

function capsule(message: DanmakuMessage) {
  const host = message.role === 'host';
  const el = document.createElement('div');
  el.className = 'absolute left-full flex h-9 items-center gap-2 rounded-full border bg-slate-950/85 pl-1 pr-4 text-base font-semibold whitespace-nowrap text-white ' +
    (host ? 'border-amber-300 shadow-[0_0_12px_#fbbf2477]' : 'border-white/25');
  const avatar = document.createElement('span');
  avatar.className = 'grid size-7 place-items-center rounded-full text-sm ' + message.avatarColor;
  avatar.textContent = message.avatarText;
  const name = document.createElement('span');
  name.className = 'max-w-36 truncate text-sm text-white/80';
  name.textContent = message.senderName;
  el.append(avatar, name);
  if (host) {
    const badge = document.createElement('b');
    badge.className = 'rounded bg-amber-300 px-1.5 text-xs text-amber-950';
    badge.textContent = '官方';
    el.append(badge);
  }
  const text = document.createElement('span');
  text.style.color = message.color;
  text.textContent = message.content;
  el.append(text);
  return el;
}

type Entry = { item: DanmakuMessage; due: number };

// Every capsule travels at the same pixels/sec. Release its lane only after the tail clears the edge.
function createTracks(root: HTMLDivElement, positions: number[], speed: DanmakuSpeed) {
  const lanes = positions.map((top) => ({ top, free: 0 }));
  const active = new Map<string, HTMLDivElement>();
  const pxPerMs = { slow: 0.085, normal: 0.14, fast: 0.22 }[speed];
  let queue: Entry[] = [];
  let previous: Set<string> | undefined;
  let timer = 0;

  function launch(item: DanmakuMessage, lane: typeof lanes[number]) {
    const el = capsule(item);
    active.set(item.id, el);
    el.style.top = lane.top + '%';
    root.append(el);
    const width = Math.max(root.clientWidth, 320);
    const length = el.offsetWidth;
    lane.free = performance.now() + (length + 32) / pxPerMs;
    el.style.setProperty('--stage-width', width + 'px');
    el.style.animation = 'live-danmaku ' + (width + length) / pxPerMs + 'ms linear forwards';
    el.onanimationend = () => {
      active.delete(item.id);
      el.remove();
    };
  }

  function pump() {
    window.clearTimeout(timer);
    while (queue.length) {
      const lane = lanes.reduce((a, b) => a.free <= b.free ? a : b);
      const wait = Math.max(lane.free, queue[0].due) - performance.now();
      if (wait > 0) {
        timer = window.setTimeout(pump, Math.ceil(wait));
        return;
      }
      launch(queue.shift()!.item, lane);
    }
  }

  function update(items: DanmakuMessage[]) {
    const ids = new Set(items.filter((m) => !m.pinned).map((m) => m.id));
    for (const [id, el] of active) {
      if (ids.has(id)) continue;
      el.remove();
      active.delete(id);
    }
    queue = queue.filter(({ item }) => ids.has(item.id));
    if (!ids.size) lanes.forEach((lane) => { lane.free = 0; });
    const fresh = items.filter((m) => !m.pinned && !previous?.has(m.id));
    const now = performance.now();
    if (!previous) {
      queue = fresh.slice(0, 8).reverse().map((item, i) => ({ item, due: now + i * 650 }));
    } else {
      queue.push(...fresh.reverse().map((item) => ({ item, due: now })));
      queue.sort((a, b) => a.due - b.due);
    }
    previous = new Set(items.map((m) => m.id));
    pump();
  }

  function dispose() {
    window.clearTimeout(timer);
    root.replaceChildren();
    active.clear();
  }
  return { update, dispose };
}

export function LiveDanmakuStageOverlay({ messages, position, speed, footer }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof createTracks> | null>(null);
  const pinned = messages.find((item) => item.pinned);
  useLayoutEffect(() => {
    if (!root.current) return;
    const positions = position === 'bottom' && footer ? [67, 75] : tracks[position];
    const scheduler = createTracks(root.current, positions, speed);
    engine.current = scheduler;
    return scheduler.dispose;
  }, [position, speed, footer]);
  useLayoutEffect(() => {
    engine.current?.update(messages);
  }, [messages, position, speed, footer]);

  return (
    <div className="pointer-events-none absolute inset-0 z-[60] overflow-hidden">
      <div ref={root} className="absolute inset-0 overflow-hidden" />
      {pinned && (
        <div className="absolute inset-x-[8%] top-2 flex items-center justify-center gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-200 via-amber-50 to-amber-300 px-5 py-1.5 font-bold text-amber-950 shadow-lg">
          <span className="shrink-0 rounded bg-amber-950 px-2 py-1 text-sm text-amber-100">置顶</span>
          <span className="max-w-36 truncate text-sm">{pinned.senderName}</span>
          <span className="line-clamp-2 break-all">{pinned.content}</span>
        </div>
      )}
      {!messages.length && !footer && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/75 px-5 py-2 text-sm text-white">
          扫码发送弹幕 · 实时上大屏 ✨
        </div>
      )}
    </div>
  );
}
