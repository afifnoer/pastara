import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { evaluateSla } from '@/lib/sla';
import type { Report } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface SlaCountdownProps {
  report: Report;
  serverTime: string;
  compact?: boolean;
  className?: string;
}

/**
 * Live SLA countdown synced to serverTime (BR-037, D-08, FR-037).
 */
export function SlaCountdown({ report, serverTime, compact = false, className }: SlaCountdownProps) {
  const [offsetMs] = useState(() => new Date(serverTime).getTime() - Date.now());
  const [nowMs, setNowMs] = useState(() => new Date(serverTime).getTime());

  const shouldTick =
    report.status === 'IN_PROGRESS' ||
    report.status === 'REOPENED_BY_AUDIT' ||
    report.status === 'PENDING_CITIZEN_SIGN_OFF';

  useEffect(() => {
    if (!shouldTick) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now() + offsetMs);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [offsetMs, shouldTick]);

  const sla = evaluateSla(report, nowMs);

  const toneClass =
    sla.zone === 'RED'
      ? 'text-[#991B1B]'
      : sla.zone === 'YELLOW' || sla.zone === 'PAUSED'
        ? 'text-[#92400E]'
        : sla.zone === 'APBD'
          ? 'text-[#1E40AF]'
          : sla.zone === 'GREEN' || sla.zone === 'STOPPED'
            ? 'text-[#065F46]'
            : 'text-[#64748B]';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold tabular-nums',
        toneClass,
        className,
      )}
    >
      {sla.zone === 'RED' ? (
        <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : sla.zone === 'APBD' ? (
        <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : sla.zone === 'STOPPED' ? (
        <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Clock className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{compact ? sla.shortCountdown : sla.label}</span>
    </span>
  );
}
