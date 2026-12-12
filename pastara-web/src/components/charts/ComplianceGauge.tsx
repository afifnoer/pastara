import { cn } from '@/lib/cn';

interface ComplianceGaugeProps {
  value: number;
  max?: number;
  label: string;
  sublabel?: string;
  suffix?: string;
  tone?: 'emerald' | 'navy' | 'apbd' | 'amber';
  surface?: 'light' | 'dark';
  size?: number;
  className?: string;
}

export function ComplianceGauge({
  value,
  max = 100,
  label,
  sublabel,
  suffix = '',
  tone = 'emerald',
  surface = 'light',
  size = 96,
  className,
}: ComplianceGaugeProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / max) * circumference;
  const isDark = surface === 'dark';

  const strokeColor = isDark
    ? '#34D399'
    : tone === 'emerald'
      ? '#077A57'
      : tone === 'apbd'
        ? '#2563EB'
        : tone === 'amber'
          ? '#D97706'
          : '#112B44';

  const trackColor = isDark ? 'rgba(255,255,255,0.18)' : '#E2E8F0';

  return (
    <div className={cn('flex items-center gap-5', className)}>
      <div
        role="img"
        aria-label={`${label}: ${clamped}${suffix} dari ${max}${suffix}`}
        className="relative flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
          <span
            className={cn(
              'font-mono text-[22px] font-extrabold leading-none',
              isDark ? 'text-white' : 'text-[#112B44]',
            )}
          >
            {clamped}
            {suffix}
          </span>
          {suffix !== '%' && (
            <span
              className={cn(
                'mt-0.5 font-mono text-[11px] font-semibold',
                isDark ? 'text-[#D6E4F0]' : 'text-[#5B687A]',
              )}
            >
              /{max}
            </span>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-1">
        <div
          className={cn(
            'text-[17px] font-bold leading-snug',
            isDark ? 'text-white' : 'text-[#112B44]',
          )}
        >
          {label}
        </div>
        {sublabel && (
          <p
            className={cn(
              'm-0 text-[14px] leading-relaxed',
              isDark ? 'text-[#D6E4F0]' : 'text-[#425466]',
            )}
          >
            {sublabel}
          </p>
        )}
      </div>
    </div>
  );
}
