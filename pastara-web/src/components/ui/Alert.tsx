import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/cn';

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

const ALERT_STYLES: Record<
  AlertVariant,
  { container: string; iconWrap: string; title: string; body: string; Icon: typeof Info }
> = {
  info: {
    container: 'border-[#CBD5E1] bg-[#F8FAFC]',
    iconWrap: 'bg-[#EBF1F6] text-[#112B44]',
    title: 'text-[#112B44]',
    body: 'text-[#425466]',
    Icon: Info,
  },
  success: {
    container: 'border-[#A7F3D0] bg-[#ECFDF5]',
    iconWrap: 'bg-[#D1FAE5] text-[#065F46]',
    title: 'text-[#065F46]',
    body: 'text-[#065F46]',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'border-[#FDE68A] bg-[#FFFBEB]',
    iconWrap: 'bg-[#FEF3C7] text-[#92400E]',
    title: 'text-[#92400E]',
    body: 'text-[#78350F]',
    Icon: AlertTriangle,
  },
  danger: {
    container: 'border-[#FECACA] bg-[#FEF2F2]',
    iconWrap: 'bg-[#FEE2E2] text-[#991B1B]',
    title: 'text-[#991B1B]',
    body: 'text-[#7F1D1D]',
    Icon: ShieldAlert,
  },
};

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function Alert({
  variant = 'info',
  title,
  children,
  action,
  compact = false,
  className,
}: AlertProps) {
  const styles = ALERT_STYLES[variant];
  const Icon = styles.Icon;

  return (
    <div
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col gap-3 rounded-xl border sm:flex-row sm:items-center sm:justify-between',
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5 sm:px-5',
        styles.container,
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div
          className={cn(
            'flex shrink-0 items-center justify-center rounded-lg',
            compact ? 'mt-0.5 h-7 w-7' : 'h-9 w-9',
            styles.iconWrap,
          )}
          aria-hidden="true"
        >
          <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={1.85} />
        </div>

        <div className="min-w-0 space-y-0.5">
          {title && (
            <div className={cn('font-semibold leading-snug', compact ? 'text-[13px]' : 'text-[14.5px]', styles.title)}>
              {title}
            </div>
          )}
          <div className={cn('leading-relaxed', compact ? 'text-[12.5px]' : 'text-[13.5px]', styles.body)}>
            {children}
          </div>
        </div>
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
