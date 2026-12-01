import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/cn';

interface ComplianceGaugeProps {
  value: number;
  max?: number;
  label: string;
  sublabel?: string;
  suffix?: string;
  tone?: 'emerald' | 'navy' | 'apbd' | 'amber';
  size?: number;
  className?: string;
}

const TONE_STROKES = {
  emerald: '#0D986E',
  navy: '#112B44',
  apbd: '#2563EB',
  amber: '#D97706',
} as const;

const TONE_TEXT = {
  emerald: 'text-[#077A57]',
  navy: 'text-[#112B44]',
  apbd: 'text-[#1E40AF]',
  amber: 'text-[#92400E]',
} as const;

/**
 * Accessible SVG Radial Progress Gauge in PASTARA Navy & Emerald tokens (tabular-nums).
 */
export function ComplianceGauge({
  value,
  max = 100,
  label,
  sublabel,
  suffix = '',
  tone = 'emerald',
  size = 104,
  className,
}: ComplianceGaugeProps) {
  const reducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(max, value));
  const ratio = max > 0 ? clamped / max : 0;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className={cn('flex items-center gap-4', className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${clamped}${suffix} dari ${max}${suffix}`}
          className="-rotate-90 block"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#DDE5EE"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={TONE_STROKES[tone]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={reducedMotion ? { strokeDashoffset: dashOffset } : { strokeDashoffset: circumference }}
            whileInView={{ strokeDashoffset: dashOffset }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
          <span className={cn('font-mono text-xl font-extrabold leading-none', TONE_TEXT[tone])}>
            {clamped}
            {suffix}
          </span>
          {!suffix && (
            <span className="mt-0.5 font-mono text-[10px] font-semibold text-[#64748B]">/{max}</span>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-1">
        <div className="text-sm font-bold leading-snug text-[#112B44]">{label}</div>
        {sublabel && <p className="text-xs leading-relaxed text-[#425466]">{sublabel}</p>}
      </div>
    </div>
  );
}
