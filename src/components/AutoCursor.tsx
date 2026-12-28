import React from 'react';

interface AutoCursorProps {
  /** Horizontal position in percentage (0 - 100) */
  x: number;
  /** Vertical position in percentage (0 - 100) */
  y: number;
  /** Whether a click ripple is currently firing */
  clicking?: boolean;
  /** Optional micro label next to cursor */
  label?: string;
}

export const AutoCursor: React.FC<AutoCursorProps> = ({ x, y, clicking = false, label }) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-30 transition-all duration-700 ease-in-out"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      {/* Expanding Click Ripple */}
      {clicking && (
        <span className="absolute -top-3 -left-3 h-7 w-7 animate-ping rounded-full border border-amber-300/80 bg-amber-300/25" />
      )}

      {/* Crisp Minimal Pointer SVG */}
      <svg
        viewBox="0 0 24 24"
        className={`h-5 w-5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] transition-transform duration-150 ${
          clicking ? 'scale-90' : 'scale-100'
        }`}
        fill="none"
      >
        <path
          d="M4.5 3.5L19.5 11.2L12.6 13.4L9.8 20.2L4.5 3.5Z"
          fill="#FFFFFF"
          stroke="#1B1028"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>

      {label && (
        <span className="mt-1 ml-3 inline-block whitespace-nowrap rounded-full border border-amber-300/40 bg-[#1B1028]/90 px-2.5 py-0.5 text-[10px] font-medium text-amber-200 shadow-lg backdrop-blur-md">
          {label}
        </span>
      )}
    </div>
  );
};
