import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GlobalStyleSpec, ScreenWidget } from '../../types/studio';

type UpdateWidget = (id: string, patch: Partial<ScreenWidget>) => void;

export interface AlignmentGuideLine {
  orientation: 'v' | 'h';
  pos: number;
  start: number;
  end: number;
  kind: 'center' | 'align';
  label?: string;
}

export interface SpacingGuide {
  orientation: 'h' | 'v';
  from: number;
  to: number;
  cross: number;
  value: number;
  equal?: boolean;
}

export interface DragGuidesState {
  mode: 'move' | 'resize';
  lines: AlignmentGuideLine[];
  spacings: SpacingGuide[];
}

const SNAP_TOL = 1.2;
const MATCH_EPS = 0.16;

function roundHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return Math.min(aEnd, bEnd) - Math.max(aStart, bStart) > 0.5;
}

function overlapCenter(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  const s = Math.max(aStart, bStart);
  const e = Math.min(aEnd, bEnd);
  return e > s ? (s + e) / 2 : (aStart + aEnd) / 2;
}

function computeSnappedAndGuides(
  raw: { x: number; y: number; w: number; h: number },
  others: ScreenWidget[],
  resize: boolean,
  disableSnap: boolean
): { box: { x: number; y: number; w: number; h: number }; guides: DragGuidesState } {
  let { x, y, w, h } = raw;

  if (!disableSnap) {
    if (!resize) {
      // --- Horizontal snap (X) ---
      let bestDx: number | null = null;
      let bestScoreX = Infinity;
      const trySnapX = (delta: number, priorityBonus = 0) => {
        const dist = Math.abs(delta);
        if (dist <= SNAP_TOL && dist - priorityBonus < bestScoreX) {
          bestScoreX = dist - priorityBonus;
          bestDx = delta;
        }
      };

      const cx = x + w / 2;
      const r = x + w;
      trySnapX(50 - cx, 0.2);
      trySnapX(0 - x, 0.05);
      trySnapX(3 - x, 0.05);
      trySnapX(97 - r, 0.05);
      trySnapX(100 - r, 0.05);

      for (const o of others) {
        const ocx = o.x + o.w / 2;
        const or = o.x + o.w;
        for (const t of [o.x, ocx, or]) {
          trySnapX(t - x);
          trySnapX(t - cx);
          trySnapX(t - r);
        }
      }

      // Equal-gap centering between nearest left & right overlapping neighbors
      let nearLeft = 0;
      let nearRight = 100;
      for (const o of others) {
        if (!rangesOverlap(y, y + h, o.y, o.y + o.h)) continue;
        if (o.x + o.w <= x + 1 && o.x + o.w > nearLeft) nearLeft = o.x + o.w;
        if (o.x >= r - 1 && o.x < nearRight) nearRight = o.x;
      }
      if (nearRight - nearLeft > w + 1) {
        trySnapX((nearLeft + nearRight) / 2 - cx, 0.12);
      }

      if (bestDx !== null) {
        x = clamp(roundHalf(x + bestDx), 0, 100 - w);
      } else {
        x = clamp(roundHalf(x), 0, 100 - w);
      }

      // --- Vertical snap (Y) ---
      let bestDy: number | null = null;
      let bestScoreY = Infinity;
      const trySnapY = (delta: number, priorityBonus = 0) => {
        const dist = Math.abs(delta);
        if (dist <= SNAP_TOL && dist - priorityBonus < bestScoreY) {
          bestScoreY = dist - priorityBonus;
          bestDy = delta;
        }
      };

      const cy = y + h / 2;
      const b = y + h;
      trySnapY(50 - cy, 0.2);
      trySnapY(0 - y, 0.05);
      trySnapY(4 - y, 0.05);
      trySnapY(96 - b, 0.05);
      trySnapY(100 - b, 0.05);

      for (const o of others) {
        const ocy = o.y + o.h / 2;
        const ob = o.y + o.h;
        for (const t of [o.y, ocy, ob]) {
          trySnapY(t - y);
          trySnapY(t - cy);
          trySnapY(t - b);
        }
      }

      let nearTop = 0;
      let nearBottom = 100;
      for (const o of others) {
        if (!rangesOverlap(x, x + w, o.x, o.x + o.w)) continue;
        if (o.y + o.h <= y + 1 && o.y + o.h > nearTop) nearTop = o.y + o.h;
        if (o.y >= b - 1 && o.y < nearBottom) nearBottom = o.y;
      }
      if (nearBottom - nearTop > h + 1) {
        trySnapY((nearTop + nearBottom) / 2 - cy, 0.12);
      }

      if (bestDy !== null) {
        y = clamp(roundHalf(y + bestDy), 0, 100 - h);
      } else {
        y = clamp(roundHalf(y), 0, 100 - h);
      }
    } else {
      // --- Resize snap (W & H) ---
      let bestDw: number | null = null;
      let bestScoreW = Infinity;
      const trySnapW = (delta: number, priorityBonus = 0) => {
        const dist = Math.abs(delta);
        if (dist <= SNAP_TOL && dist - priorityBonus < bestScoreW) {
          bestScoreW = dist - priorityBonus;
          bestDw = delta;
        }
      };

      const r = x + w;
      trySnapW(50 - r, 0.15);
      trySnapW(97 - r, 0.05);
      trySnapW(100 - r, 0.05);
      for (const o of others) {
        for (const t of [o.x, o.x + o.w / 2, o.x + o.w]) {
          trySnapW(t - r);
        }
        trySnapW(o.w - w, 0.05);
      }
      w = clamp(roundHalf(bestDw !== null ? w + bestDw : w), 12, 100 - x);

      let bestDh: number | null = null;
      let bestScoreH = Infinity;
      const trySnapH = (delta: number, priorityBonus = 0) => {
        const dist = Math.abs(delta);
        if (dist <= SNAP_TOL && dist - priorityBonus < bestScoreH) {
          bestScoreH = dist - priorityBonus;
          bestDh = delta;
        }
      };

      const b = y + h;
      trySnapH(50 - b, 0.15);
      trySnapH(96 - b, 0.05);
      trySnapH(100 - b, 0.05);
      for (const o of others) {
        for (const t of [o.y, o.y + o.h / 2, o.y + o.h]) {
          trySnapH(t - b);
        }
        trySnapH(o.h - h, 0.05);
      }
      h = clamp(roundHalf(bestDh !== null ? h + bestDh : h), 8, 100 - y);
    }
  } else {
    x = clamp(roundHalf(x), 0, 100 - w);
    y = clamp(roundHalf(y), 0, 100 - h);
    w = clamp(roundHalf(w), 12, 100 - x);
    h = clamp(roundHalf(h), 8, 100 - y);
  }

  // --- Collect visible alignment guide lines ---
  const linesMap = new Map<string, AlignmentGuideLine>();
  const addLine = (line: AlignmentGuideLine) => {
    const key = `${line.orientation}:${line.kind}:${roundHalf(line.pos)}`;
    const existing = linesMap.get(key);
    if (existing) {
      existing.start = Math.min(existing.start, line.start);
      existing.end = Math.max(existing.end, line.end);
      if (line.label && !existing.label) existing.label = line.label;
    } else {
      linesMap.set(key, { ...line });
    }
  };

  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = x + w;
  const b = y + h;

  if (Math.abs(cx - 50) <= MATCH_EPS) {
    addLine({ orientation: 'v', pos: 50, start: 0, end: 100, kind: 'center', label: '水平居中' });
  }
  if (Math.abs(cy - 50) <= MATCH_EPS) {
    addLine({ orientation: 'h', pos: 50, start: 0, end: 100, kind: 'center', label: '垂直居中' });
  }

  const activeXs = resize ? [r] : [x, cx, r];
  const activeYs = resize ? [b] : [y, cy, b];

  for (const o of others) {
    const ocx = o.x + o.w / 2;
    const ocy = o.y + o.h / 2;
    const or = o.x + o.w;
    const ob = o.y + o.h;

    for (const ax of activeXs) {
      for (const ox of [o.x, ocx, or]) {
        if (Math.abs(ax - ox) <= MATCH_EPS) {
          addLine({
            orientation: 'v',
            pos: ox,
            start: Math.min(y, o.y),
            end: Math.max(b, ob),
            kind: 'align',
          });
        }
      }
    }

    for (const ay of activeYs) {
      for (const oy of [o.y, ocy, ob]) {
        if (Math.abs(ay - oy) <= MATCH_EPS) {
          addLine({
            orientation: 'h',
            pos: oy,
            start: Math.min(x, o.x),
            end: Math.max(r, or),
            kind: 'align',
          });
        }
      }
    }
  }

  // --- Collect live distance / spacing guides ---
  const spacings: SpacingGuide[] = [];

  let leftRef: { edge: number; cross: number } = { edge: 0, cross: cy };
  let rightRef: { edge: number; cross: number } = { edge: 100, cross: cy };
  for (const o of others) {
    if (!rangesOverlap(y, b, o.y, o.y + o.h)) continue;
    const or = o.x + o.w;
    if (or <= x + 0.05 && or > leftRef.edge) {
      leftRef = { edge: or, cross: overlapCenter(y, b, o.y, o.y + o.h) };
    }
    if (o.x >= r - 0.05 && o.x < rightRef.edge) {
      rightRef = { edge: o.x, cross: overlapCenter(y, b, o.y, o.y + o.h) };
    }
  }
  const leftDist = roundHalf(x - leftRef.edge);
  const rightDist = roundHalf(rightRef.edge - r);
  const equalH = leftDist >= 0.5 && rightDist >= 0.5 && Math.abs(leftDist - rightDist) <= 0.2;
  if (leftDist >= 0.5) {
    spacings.push({
      orientation: 'h',
      from: leftRef.edge,
      to: x,
      cross: leftRef.cross,
      value: leftDist,
      equal: equalH,
    });
  }
  if (rightDist >= 0.5) {
    spacings.push({
      orientation: 'h',
      from: r,
      to: rightRef.edge,
      cross: rightRef.cross,
      value: rightDist,
      equal: equalH,
    });
  }

  let topRef: { edge: number; cross: number } = { edge: 0, cross: cx };
  let bottomRef: { edge: number; cross: number } = { edge: 100, cross: cx };
  for (const o of others) {
    if (!rangesOverlap(x, r, o.x, o.x + o.w)) continue;
    const ob = o.y + o.h;
    if (ob <= y + 0.05 && ob > topRef.edge) {
      topRef = { edge: ob, cross: overlapCenter(x, r, o.x, o.x + o.w) };
    }
    if (o.y >= b - 0.05 && o.y < bottomRef.edge) {
      bottomRef = { edge: o.y, cross: overlapCenter(x, r, o.x, o.x + o.w) };
    }
  }
  const topDist = roundHalf(y - topRef.edge);
  const bottomDist = roundHalf(bottomRef.edge - b);
  const equalV = topDist >= 0.5 && bottomDist >= 0.5 && Math.abs(topDist - bottomDist) <= 0.2;
  if (topDist >= 0.5) {
    spacings.push({
      orientation: 'v',
      from: topRef.edge,
      to: y,
      cross: topRef.cross,
      value: topDist,
      equal: equalV,
    });
  }
  if (bottomDist >= 0.5) {
    spacings.push({
      orientation: 'v',
      from: b,
      to: bottomRef.edge,
      cross: bottomRef.cross,
      value: bottomDist,
      equal: equalV,
    });
  }

  return {
    box: { x, y, w, h },
    guides: {
      mode: resize ? 'resize' : 'move',
      lines: Array.from(linesMap.values()),
      spacings,
    },
  };
}

export function useWidgetDraft(commit?: UpdateWidget) {
  const [draft, setDraft] = useState<ScreenWidget | null>(null);
  const [guides, setGuides] = useState<DragGuidesState | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const latest = useRef(commit);
  useLayoutEffect(() => { latest.current = commit; }, [commit]);
  useLayoutEffect(() => () => cleanup.current?.(), []);

  function start(
    e: ReactPointerEvent,
    widget: ScreenWidget,
    rect: DOMRect,
    resize: boolean,
    otherWidgets: ScreenWidget[] = []
  ) {
    if (cleanup.current || !e.isPrimary || e.button !== 0) return;
    const { clientX, clientY, pointerId } = e;
    const { x, y, w, h } = widget;
    const initial = resize ? { w, h } : { x, y };
    let patch: Partial<ScreenWidget> = initial;
    let latestGuides: DragGuidesState | null = null;
    let frame = 0;

    function move(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      const dx = ((event.clientX - clientX) * 100) / rect.width;
      const dy = ((event.clientY - clientY) * 100) / rect.height;
      const raw = resize
        ? {
            x,
            y,
            w: clamp(w + dx, 12, 100 - x),
            h: clamp(h + dy, 8, 100 - y),
          }
        : {
            x: clamp(x + dx, 0, 100 - w),
            y: clamp(y + dy, 0, 100 - h),
            w,
            h,
          };

      const { box, guides: nextGuides } = computeSnappedAndGuides(
        raw,
        otherWidgets,
        resize,
        event.altKey
      );
      const nextPatch = resize ? { w: box.w, h: box.h } : { x: box.x, y: box.y };
      patch = nextPatch;
      latestGuides = nextGuides;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setDraft({ ...widget, ...patch });
        setGuides(latestGuides);
      });
    }

    function clear() {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', cancel);
      cleanup.current = null;
    }

    function cancel() {
      clear();
      setDraft(null);
      setGuides(null);
    }

    function end(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      if (event.type === 'pointerup') move(event);
      cancel();
      if (event.type !== 'pointerup') return;
      if (patch.x !== initial.x || patch.y !== initial.y || patch.w !== initial.w || patch.h !== initial.h) {
        latest.current?.(widget.id, patch);
      }
    }

    cleanup.current = clear;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('blur', cancel);
  }
  return { draft, guides, start };
}

type StylePatch = Partial<Pick<GlobalStyleSpec, 'bgBrightness' | 'bgShadowOpacity' | 'customBgColor' | 'customBgImage'>>;

export function useStyleDraft(scope: string, commit: (patch: StylePatch) => void) {
  const [preview, setPreview] = useState<StylePatch>({});
  const pending = useRef<StylePatch | null>(null);
  const frame = useRef(0);
  const timer = useRef(0);
  const dragging = useRef(false);
  const latest = useRef(commit);
  useLayoutEffect(() => { latest.current = commit; }, [commit]);

  function reset() {
    window.clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    dragging.current = false;
    pending.current = null;
  }

  function finish() {
    const patch = pending.current;
    reset();
    if (!patch) return;
    setPreview({});
    latest.current(patch);
  }

  useLayoutEffect(() => {
    setPreview({});
    return reset;
  }, [scope]);

  function change(patch: StylePatch) {
    pending.current = { ...pending.current, ...patch };
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        setPreview(pending.current ?? {});
      });
    }
    if (dragging.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(finish, 250);
  }

  const rangeEvents = {
    onPointerDown: (event: ReactPointerEvent<HTMLInputElement>) => {
      window.clearTimeout(timer.current);
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp: finish, onLostPointerCapture: finish, onBlur: finish, onKeyUp: finish,
  };
  return { preview, change, finish, rangeEvents };
}
