import { AlertTriangle, Lock } from 'lucide-react';
import { STATUS_CONFIG } from '@/config/statuses';
import type { TicketStatus } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface StatusIndicatorProps {
  status: TicketStatus;
  compact?: boolean;
  className?: string;
}

/**
 * Quiet editorial status indicator (6px dot + plain Indonesian text, WCAG 1.4.1 & NFR-014).
 */
export function StatusIndicator({ status, compact = false, className }: StatusIndicatorProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-[13px] font-semibold leading-tight', className)}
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

export function RiskFlag({
  kind,
  label,
}: {
  kind: 'overdue' | 'geotag' | 'secret' | 'milestone';
  label: string;
}) {
  if (kind === 'secret') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#112B44]">
        <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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
    <span className={cn('inline-flex items-center gap-1 text-xs font-semibold', color)}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
