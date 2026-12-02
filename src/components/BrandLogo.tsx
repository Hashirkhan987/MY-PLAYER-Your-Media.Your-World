import React, { useId } from 'react';

interface BrandLogoProps {
  size?: number;
  showWordmark?: boolean;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 36,
  showWordmark = true,
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `mp_grad_main_${uid}`;
  const gradAccent = `mp_grad_accent_${uid}`;

  return (
    <div className="inline-flex items-center gap-3 select-none shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_14px_rgba(59,130,246,0.28)]"
      >
        <defs>
          <linearGradient id={gradMain} x1="6" y1="8" x2="58" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="48%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id={gradAccent} x1="26" y1="22" x2="48" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
        </defs>

        {/* Rounded dark obsidian enclosure */}
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          className="fill-[#0B1020] stroke-blue-500/30"
          strokeWidth="1.5"
        />

        {/* Original M-shaped geometric ribbon forming an integrated forward play-button silhouette */}
        <path
          d="M14 48V18.5C14 16.5 16.3 15.4 17.9 16.7L32 28.2L46.1 16.7C47.7 15.4 50 16.5 50 18.5V48"
          stroke={`url(#${gradMain})`}
          strokeWidth="6.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Central Play Triangle integrated directly inside the M valley */}
        <path
          d="M27.5 34.2C27.5 32.8 29 31.9 30.2 32.6L40.6 38.6C41.8 39.3 41.8 41 40.6 41.7L30.2 47.7C29 48.4 27.5 47.5 27.5 46.1V34.2Z"
          fill={`url(#${gradAccent})`}
        />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white ${
            compact ? 'text-base' : 'text-lg'
          }`}
        >
          MY PLAYER
        </span>
      )}
    </div>
  );
};
