import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp } from 'lucide-react';

interface HelpHintProps {
  text: string;
  align?: 'left' | 'right' | 'center';
  placement?: 'bottom' | 'top';
}

/**
 * Bare "?" help indicator (Rule 5 & Rule 9):
 * - Shows tooltip immediately on mouse hover (no click needed), hides on mouse leave
 * - Portaled to document.body with position: fixed so NO ancestor overflow/transform clips it
 * - Explicitly sets whitespace-normal so inherited whitespace-nowrap never stretches text off-screen
 * - Auto-clamps & flips within viewport bounds
 */
export const HelpHint: React.FC<HelpHintProps> = ({
  text,
  align = 'center',
  placement = 'bottom',
}) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: -9999,
    left: -9999,
    ready: false,
  });

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { top: -9999, left: -9999, ready: false } : prev));
      return;
    }
    const triggerEl = triggerRef.current;
    const tipEl = tooltipRef.current;
    if (!triggerEl || !tipEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const tipW = tipEl.offsetWidth || 264;
    const tipH = tipEl.offsetHeight || 64;
    const margin = 12;
    const gap = 8;

    let left =
      align === 'left'
        ? rect.left
        : align === 'right'
          ? rect.right - tipW
          : rect.left + rect.width / 2 - tipW / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - tipW - margin));

    let top = placement === 'top' ? rect.top - tipH - gap : rect.bottom + gap;
    if (placement === 'bottom' && top + tipH > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - tipH - gap);
    } else if (placement === 'top' && top < margin) {
      top = Math.min(window.innerHeight - tipH - margin, rect.bottom + gap);
    }

    setCoords({ top, left, ready: true });
  }, [open, text, align, placement]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span
      ref={triggerRef}
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        role="button"
        tabIndex={0}
        aria-label="查看说明"
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={`inline-flex h-[18px] w-[18px] cursor-help items-center justify-center rounded-full transition ${
          open ? 'text-violet-700' : 'text-slate-400 hover:text-violet-600'
        }`}
      >
        <CircleHelp className="h-4 w-4" />
      </span>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            style={{
              top: coords.top,
              left: coords.left,
              visibility: coords.ready ? 'visible' : 'hidden',
            }}
            className="pointer-events-none fixed z-[9999] w-64 max-w-[calc(100vw-24px)] rounded-xl border border-violet-300/40 bg-[#261B47] px-3.5 py-2.5 text-left text-[13px] font-normal leading-relaxed whitespace-normal break-words text-violet-50 shadow-2xl"
          >
            {text}
          </div>,
          document.body
        )}
    </span>
  );
};
