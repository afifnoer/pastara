import { cn } from '@/lib/cn';

interface PastaraLogoProps {
  compact?: boolean;
  variant?: 'light' | 'dark';
  className?: string;
}

/**
 * Official PASTARA horizontal lockup (Option 1 — dual-track geometric "P" in #112B44 & #0D986E).
 * Supports `variant="dark"` for high-contrast display on Civic Deep Navy (#112B44) surfaces.
 */
export function PastaraLogo({ compact = false, variant = 'light', className }: PastaraLogoProps) {
  const isDark = variant === 'dark';
  const primaryStroke = isDark ? '#FFFFFF' : '#112B44';
  const accentStroke = isDark ? '#4ADEA8' : '#0D986E';
  const wordmarkClass = isDark ? 'text-white' : 'text-[#112B44]';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={compact ? 26 : 32}
        height={compact ? 26 : 32}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 34V14C9 8.5 13.5 4 19 4H21"
          stroke={primaryStroke}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M13 31V14.5C13 11 15.8 8 19.5 8H21"
          stroke={primaryStroke}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M9 34L13 37L17 34V16"
          stroke={primaryStroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M21 5.5C28.5 5.5 34.5 11.2 34.5 18.5C34.5 25.8 28.5 31.5 21 31.5H17"
          stroke={accentStroke}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M21 12.2C24.8 12.2 27.8 15 27.8 18.5C27.8 22 24.8 24.8 21 24.8H17.5"
          stroke={accentStroke}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={cn(
          'font-display font-extrabold tracking-[-0.03em] leading-none',
          compact ? 'text-[16px]' : 'text-[18px]',
          wordmarkClass,
        )}
      >
        PASTARA
      </span>
    </span>
  );
}
