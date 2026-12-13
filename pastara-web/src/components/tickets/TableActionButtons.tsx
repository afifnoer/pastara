import { cva, type VariantProps } from 'class-variance-authority';
import { ChevronRight, Eye } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { buildTicketLinkState } from '@/lib/navigation';

const tableActionVariants = cva(
  'group inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold whitespace-nowrap transition-all duration-150 select-none active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 md:h-[34px] md:min-h-[34px] md:text-[12.5px]',
  {
    variants: {
      intent: {
        emerald:
          'border-[#066346] bg-gradient-to-b from-[#08825D] to-[#066B4C] text-white shadow-[0_1px_2px_rgba(7,122,87,0.24),inset_0_1px_0_rgba(255,255,255,0.2)] hover:-translate-y-[0.5px] hover:border-[#05523A] hover:from-[#077654] hover:to-[#055B40] hover:shadow-[0_4px_12px_-2px_rgba(7,122,87,0.36),inset_0_1px_0_rgba(255,255,255,0.22)]',
        navy:
          'border-[#0B1E30] bg-gradient-to-b from-[#173859] to-[#112B44] text-white shadow-[0_1px_2px_rgba(17,43,68,0.24),inset_0_1px_0_rgba(255,255,255,0.16)] hover:-translate-y-[0.5px] hover:border-[#091827] hover:from-[#1D466E] hover:to-[#143352] hover:shadow-[0_4px_12px_-2px_rgba(17,43,68,0.32),inset_0_1px_0_rgba(255,255,255,0.18)]',
        slate:
          'border-[#CBD8E6] bg-gradient-to-b from-white to-[#F4F7FA] text-[#112B44] shadow-[0_1px_2px_rgba(17,43,68,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] hover:-translate-y-[0.5px] hover:border-[#112B44] hover:from-[#173859] hover:to-[#112B44] hover:text-white hover:shadow-[0_4px_12px_-2px_rgba(17,43,68,0.24),inset_0_1px_0_rgba(255,255,255,0.14)]',
        amber:
          'border-[#F3D19C] bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] text-[#92400E] shadow-[0_1px_2px_rgba(146,64,14,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] hover:-translate-y-[0.5px] hover:border-[#92400E] hover:from-[#B45309] hover:to-[#92400E] hover:text-white hover:shadow-[0_4px_12px_-2px_rgba(180,83,9,0.28)]',
        dangerSoft:
          'border-[#F5C2C7] bg-gradient-to-b from-[#FFF5F5] to-[#FEE2E2] text-[#991B1B] shadow-[0_1px_2px_rgba(153,27,27,0.08),inset_0_1px_0_rgba(255,255,255,0.8)] hover:-translate-y-[0.5px] hover:border-[#7F1D1D] hover:from-[#B91C1C] hover:to-[#991B1B] hover:text-white hover:shadow-[0_4px_12px_-2px_rgba(185,28,28,0.28)]',
        subtle:
          'border-[#DCE3EC] bg-white text-[#425466] shadow-[0_1px_1.5px_rgba(17,43,68,0.04)] hover:-translate-y-[0.5px] hover:border-[#94A3B8] hover:bg-[#F8FAFC] hover:text-[#112B44]',
      },
    },
    defaultVariants: {
      intent: 'emerald',
    },
  },
);

export interface TableActionButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof tableActionVariants> {
  icon?: ReactNode;
}

export function TableActionButton({
  className,
  intent,
  icon,
  children,
  type = 'button',
  ...props
}: TableActionButtonProps) {
  return (
    <button
      type={type}
      className={cn(tableActionVariants({ intent }), className)}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

interface TableDetailLinkProps {
  to: string;
  label?: string;
  className?: string;
  state?: unknown;
}

export function TableDetailLink({
  to,
  label = 'Detail',
  className,
  state,
}: TableDetailLinkProps) {
  const location = useLocation();
  const linkState = state ?? buildTicketLinkState(location);

  return (
    <Link
      to={to}
      state={linkState}
      className={cn(
        'group inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#CBD8E6] bg-gradient-to-b from-white to-[#F4F7FA] px-3 text-[13px] font-semibold whitespace-nowrap text-[#112B44] no-underline shadow-[0_1px_2px_rgba(17,43,68,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-150 hover:-translate-y-[0.5px] hover:border-[#112B44] hover:from-[#173859] hover:to-[#112B44] hover:text-white hover:shadow-[0_4px_12px_-2px_rgba(17,43,68,0.24),inset_0_1px_0_rgba(255,255,255,0.14)] active:translate-y-0 active:scale-[0.98] md:h-[34px] md:min-h-[34px] md:text-[12.5px]',
        className,
      )}
    >
      <Eye
        className="h-3.5 w-3.5 shrink-0 text-[#077A57] transition-colors duration-150 group-hover:text-[#34D399]"
        strokeWidth={2}
        aria-hidden="true"
      />
      <span>{label}</span>
      <ChevronRight
        className="-ml-0.5 h-3.5 w-3.5 shrink-0 text-[#64748B] transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-white/90"
        strokeWidth={2.2}
        aria-hidden="true"
      />
    </Link>
  );
}
