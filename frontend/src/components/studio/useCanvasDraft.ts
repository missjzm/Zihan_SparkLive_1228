import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GlobalStyleSpec, ScreenWidget } from '../../types/studio';

type UpdateWidget = (id: string, patch: Partial<ScreenWidget>) => void;

export function useWidgetDraft(commit?: UpdateWidget) {
  const [draft, setDraft] = useState<ScreenWidget | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const latest = useRef(commit);
  useLayoutEffect(() => { latest.current = commit; }, [commit]);
  useLayoutEffect(() => () => cleanup.current?.(), []);

  function start(e: ReactPointerEvent, widget: ScreenWidget, rect: DOMRect, resize: boolean) {
    if (cleanup.current || !e.isPrimary || e.button !== 0) return;
    const { clientX, clientY, pointerId } = e;
    const { x, y, w, h } = widget;
    const initial = resize ? { w, h } : { x, y };
    let patch = initial;
    let frame = 0;

    function move(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      const dx = (event.clientX - clientX) * 100 / rect.width;
      const dy = (event.clientY - clientY) * 100 / rect.height;
      const a = Math.round(resize ? Math.max(12, Math.min(100 - x, w + dx)) : Math.max(0, Math.min(100 - w, x + dx)));
      const b = Math.round(resize ? Math.max(8, Math.min(100 - y, h + dy)) : Math.max(0, Math.min(100 - h, y + dy)));
      if (resize ? patch.w === a && patch.h === b : patch.x === a && patch.y === b) return;
      patch = resize ? { w: a, h: b } : { x: a, y: b };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setDraft({ ...widget, ...patch });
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
  return { draft, start };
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
