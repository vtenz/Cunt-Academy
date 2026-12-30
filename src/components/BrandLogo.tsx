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
    <div className={`inline-flex items-center gap-2.5 select-none group ${className}`}>
      <div
        className={`${presetDimensions} relative shrink-0 rounded-[2px] border-2 border-[var(--separator-strong)] bg-[var(--bg-surface-tertiary)] overflow-hidden transition-transform duration-150 group-hover:-rotate-3`}
        style={{ boxShadow: '2px 2px 0 rgba(0, 0, 0, 0.35)' }}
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
            x="18"
            y="22"
            width="92"
            height="60"
            fill="var(--bg-surface-secondary)"
            stroke="var(--accent-blue)"
            strokeWidth="5"
          />
          <path d="M52 38L84 52L52 66Z" fill="var(--status-green)" />
          <rect x="24" y="92" width="80" height="7" fill="var(--label-primary)" />
          <rect x="36" y="105" width="56" height="6" fill="var(--status-orange)" />
        </svg>
      </div>

      {displayWordmark && (
        <div className="leading-tight min-w-0">
          <div className="ribo-display-title text-[20px] whitespace-nowrap truncate">
            Cunt Academy
          </div>
          {subtitle && (
            <div className="text-[10.5px] font-mono text-[var(--label-secondary)] whitespace-nowrap truncate mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
