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
          md: 'w-10 h-10',
          lg: 'w-12 h-12',
          xl: 'w-16 h-16',
        }[size]
      : '';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${presetDimensions} relative shrink-0 rounded-xl overflow-hidden border border-slate-700/60 bg-slate-900 shadow-sm`}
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
          <defs>
            <linearGradient id="caLogoBg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="55%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
            <linearGradient id="caLogoPlay" x1="50" y1="42" x2="84" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <rect width="128" height="128" rx="26" fill="url(#caLogoBg)" />
          <rect
            x="24"
            y="30"
            width="80"
            height="58"
            rx="12"
            transform="rotate(-7 64 59)"
            fill="#6366F1"
            fillOpacity="0.35"
            stroke="#818CF8"
            strokeWidth="2.5"
          />
          <rect
            x="24"
            y="30"
            width="80"
            height="58"
            rx="12"
            transform="rotate(7 64 59)"
            fill="#10B981"
            fillOpacity="0.35"
            stroke="#34D399"
            strokeWidth="2.5"
          />
          <rect
            x="22"
            y="28"
            width="84"
            height="62"
            rx="14"
            fill="#0F172A"
            stroke="#6366F1"
            strokeWidth="3.5"
          />
          <path
            d="M53 44.5C53 42.1 55.6 40.6 57.7 41.8L81.2 55.3C83.3 56.5 83.3 59.5 81.2 60.7L57.7 74.2C55.6 75.4 53 73.9 53 71.5V44.5Z"
            fill="url(#caLogoPlay)"
          />
          <rect x="28" y="98" width="72" height="5.5" rx="2.75" fill="#F1F5F9" />
          <rect x="38" y="109" width="52" height="5.5" rx="2.75" fill="#F59E0B" />
        </svg>
      </div>

      {displayWordmark && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-emerald-500 font-bold tracking-widest uppercase">
              Cunt
            </span>
            <span className="text-[10px] font-mono text-indigo-400 font-semibold">v4.8</span>
          </div>
          <div className="text-sm font-extrabold tracking-wide duo-text-main">ACADEMY</div>
          {subtitle && <div className="text-[10px] duo-text-muted font-medium mt-0.5">{subtitle}</div>}
        </div>
      )}
    </div>
  );
};
