import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | number;
  showText?: boolean;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText,
  showWordmark,
  subtitle,
  className = '',
}) => {
  const displayWordmark = showWordmark ?? showText ?? false;
  const presetDimensions =
    typeof size === 'string'
      ? {
          sm: 'w-7 h-7',
          md: 'w-9 h-9',
          lg: 'w-11 h-11',
          xl: 'w-14 h-14',
        }[size]
      : '';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${presetDimensions} relative shrink-0 rounded-[10px] overflow-hidden shadow-sm`}
        style={{ background: 'linear-gradient(145deg, #007AFF 0%, #0055D4 100%)' }}
        data-testid="cunt-academy-emblem"
      >
        <svg
          width={typeof size === 'number' ? size : undefined}
          height={typeof size === 'number' ? size : undefined}
          viewBox="0 0 128 128"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={typeof size === 'number' ? 'block' : 'w-full h-full'}
          role="img"
          aria-label="Cunt Academy Emblem Logo"
        >
          <rect
            x="22"
            y="24"
            width="84"
            height="58"
            rx="16"
            fill="rgba(255,255,255,0.22)"
          />
          <path
            d="M54 41.5C54 39.2 56.5 37.8 58.5 38.9L80.2 51.4C82.2 52.5 82.2 55.5 80.2 56.6L58.5 69.1C56.5 70.2 54 68.8 54 66.5V41.5Z"
            fill="#FFFFFF"
          />
          <rect x="28" y="92" width="72" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.92" />
          <rect x="40" y="104" width="48" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.58" />
        </svg>
      </div>

      {displayWordmark && (
        <div className="leading-tight min-w-0">
          <div className="text-[14px] font-semibold tracking-[-0.015em] duo-text-main whitespace-nowrap truncate">
            Cunt Academy
          </div>
          {subtitle && (
            <div className="text-[11px] duo-text-muted font-medium whitespace-nowrap truncate">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
