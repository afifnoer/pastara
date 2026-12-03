import { AlertTriangle, Lock } from 'lucide-react';
import { STATUS_CONFIG } from '@/config/statuses';
import type { TicketStatus } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface StatusIndicatorProps {
  status: TicketStatus;
  compact?: boolean;
  className?: string;
}

export function StatusIndicator({ status, compact = false, className }: StatusIndicatorProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={cn('inline-flex items-center gap-2 text-[14px] font-semibold leading-tight', className)}
      style={{ color: cfg.textColor }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: cfg.dotColor }}
        aria-hidden="true"
      />
      <span>{compact ? cfg.shortLabel : cfg.label}</span>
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
