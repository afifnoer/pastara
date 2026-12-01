import { cn } from '@/lib/cn';

interface DualTrackMotifProps {
  variant?: 'light' | 'dark';
  className?: string;
}

/**
 * Bespoke curved dual-track SVG geometry derived directly from Logo Option 1's parallel "P" strokes.
 * Decorative only (aria-hidden="true"), giving PASTARA unmistakable brand DNA.
 */
export function DualTrackMotif({ variant = 'light', className }: DualTrackMotifProps) {
  const isDark = variant === 'dark';
  const primary = isDark ? '#FFFFFF' : '#112B44';
  const emerald = isDark ? '#34D399' : '#0D986E';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 360"
      fill="none"
      className={cn('pointer-events-none select-none', className)}
    >
      {/* Outer Navy/White structural track */}
      <path
        d="M40 340V150C40 84 94 30 160 30H210C276 30 330 84 330 150C330 216 276 270 210 270H120"
        stroke={primary}
        strokeWidth="3"
        strokeOpacity={isDark ? '0.14' : '0.09'}
        strokeLinecap="round"
      />
      <path
        d="M74 340V152C74 103 113 64 162 64H208C257 64 296 103 296 152C296 201 257 240 208 240H136"
        stroke={primary}
        strokeWidth="2"
        strokeOpacity={isDark ? '0.1' : '0.07'}
        strokeLinecap="round"
      />
      {/* Inner Emerald signature dual-track arc */}
      <path
        d="M170 48H210C266 48 312 94 312 150C312 206 266 252 210 252H150"
        stroke={emerald}
        strokeWidth="8"
        strokeOpacity={isDark ? '0.26' : '0.14'}
        strokeLinecap="round"
      />
      <path
        d="M174 84H206C242 84 272 114 272 150C272 186 242 216 206 216H160"
        stroke={emerald}
        strokeWidth="5"
        strokeOpacity={isDark ? '0.2' : '0.12'}
        strokeLinecap="round"
      />
    </svg>
  );
}
