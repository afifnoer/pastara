import { AlertTriangle, Lock } from 'lucide-react';
import { STATUS_CONFIG } from '@/config/statuses';
import type { TicketStatus } from '@/types/pastara';
import { cn } from '@/lib/cn';

const BADGE_SURFACE_BY_BUCKET: Record<
  (typeof STATUS_CONFIG)[TicketStatus]['statBucket'],
  string
> = {
  TRANSIENT: 'border-[#CBD5E1] bg-[#F8FAFC]',
  PENDING_VERIFY: 'border-[#CBD5E1] bg-[#F8FAFC]',
  REJECTED: 'border-[#CBD5E1] bg-[#F1F5F9]',
  BUDGET_SCHEDULED: 'border-[#BFDBFE] bg-[#EFF6FF]',
  IN_PROGRESS: 'border-[#FED7AA] bg-[#FFF7ED]',
  PENDING_SIGN_OFF: 'border-[#FDE68A] bg-[#FFFBEB]',
  DISPUTED: 'border-[#FECACA] bg-[#FEF2F2]',
  VERIFIED_PHYSICAL: 'border-[#A7F3D0] bg-[#ECFDF5]',
  CLOSED_AUDIT: 'border-[#BBF7D0] bg-[#F0FDF4]',
};

interface StatusIndicatorProps {
  status: TicketStatus;
  compact?: boolean;
  variant?: 'inline' | 'badge';
  className?: string;
}

export function StatusIndicator({
  status,
  compact = false,
  variant = 'inline',
  className,
}: StatusIndicatorProps) {
  const cfg = STATUS_CONFIG[status];

  if (variant === 'badge') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold leading-5 whitespace-nowrap',
          BADGE_SURFACE_BY_BUCKET[cfg.statBucket],
          className,
        )}
        style={{ color: cfg.textColor }}
      >
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: cfg.dotColor }}
          aria-hidden="true"
        />
        <span>{compact ? cfg.shortLabel : cfg.label}</span>
      </span>
    );
  }

  return (
    <span
      className={cn('inline-flex items-center gap-2 text-[14px] font-semibold leading-tight', className)}
      style={{ color: cfg.textColor }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: cfg.dotColor }}
        aria-hidden="true"
      />
      <span>{compact ? cfg.shortLabel : cfg.label}</span>
    </span>
  );
}

const ENTITY_TONE_STYLES = {
  active: {
    pill: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]',
    dot: 'bg-[#077A57]',
  },
  inactive: {
    pill: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]',
    dot: 'bg-[#64748B]',
  },
  warning: {
    pill: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    dot: 'bg-[#D97706]',
  },
  danger: {
    pill: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]',
    dot: 'bg-[#DC2626]',
  },
  info: {
    pill: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]',
    dot: 'bg-[#2563EB]',
  },
} as const;

export function EntityStatusBadge({
  tone,
  label,
  className,
}: {
  tone: keyof typeof ENTITY_TONE_STYLES;
  label: string;
  className?: string;
}) {
  const styles = ENTITY_TONE_STYLES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold leading-5 whitespace-nowrap',
        styles.pill,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', styles.dot)} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function RiskFlag({
  kind,
  label,
}: {
  kind: 'overdue' | 'geotag' | 'secret' | 'milestone';
  label: string;
}) {
  if (kind === 'secret') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#112B44]">
        <Lock className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  const color =
    kind === 'overdue'
      ? 'text-[#991B1B]'
      : kind === 'milestone'
        ? 'text-[#1E40AF]'
        : 'text-[#92400E]';
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-semibold', color)}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
