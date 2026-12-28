import React, { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  showSubtext?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  showSubtext = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const iconSize = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Ultra-minimal geometric 4-point star emblem */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${iconSize}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`star-${uid}`} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#F472B6" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.2C12.7 8.4 15.6 11.3 21.8 12C15.6 12.7 12.7 15.6 12 21.8C11.3 15.6 8.4 12.7 2.2 12C8.4 11.3 11.3 8.4 12 2.2Z"
          fill={`url(#star-${uid})`}
        />
      </svg>

      {showText && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-semibold tracking-wide text-white ${
              size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-base' : 'text-[15px]'
            }`}
          >
            星燃现场
          </span>
          {showSubtext && (
            <span className="mt-1 text-[9px] font-medium tracking-[0.22em] text-purple-200/60 uppercase">
              SPARKLIVE
            </span>
          )}
        </span>
      )}
    </span>
  );
};
