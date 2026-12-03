import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150 select-none active:scale-[0.99] disabled:opacity-55',
  {
    variants: {
      variant: {
        primary:
          'bg-[#112B44] text-white shadow-2xs hover:bg-[#1A3D5F] active:bg-[#0C2034]',
        secondary:
          'border border-[#CBD5E1] bg-white text-[#112B44] shadow-2xs hover:border-[#94A3B8] hover:bg-[#F8FAFC] active:bg-[#F1F5F9]',
        emerald:
          'bg-[#077A57] text-white shadow-2xs hover:bg-[#065F46] active:bg-[#054E3A]',
        apbd: 'bg-[#1E40AF] text-white shadow-2xs hover:bg-[#1D4ED8] active:bg-[#1E3A8A]',
        danger: 'bg-[#991B1B] text-white shadow-2xs hover:bg-[#7F1D1D] active:bg-[#691717]',
        dangerOutline:
          'border border-[#FCA5A5] bg-white text-[#991B1B] shadow-2xs hover:border-[#B91C1C] hover:bg-[#FEF2F2] active:bg-[#FEE2E2]',
        outline:
          'border border-[#7B8FA6] bg-white text-[#112B44] shadow-2xs hover:border-[#112B44] hover:bg-[#F4F7FA] active:bg-[#E2E8F0]',
        subtle: 'bg-[#F4F7FA] text-[#112B44] hover:bg-[#E2E8F0] active:bg-[#CBD5E1]',
        ghost: 'bg-transparent text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44]',
      },
      size: {
        xs: 'min-h-[34px] rounded-md px-2.5 text-[13px]',
        sm: 'min-h-[40px] px-3.5 text-[13.5px]',
        md: 'min-h-[44px] px-4.5 text-[14.5px]',
        lg: 'min-h-[50px] px-6 text-[15.5px]',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  isLoading,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" strokeWidth={2} aria-hidden="true" />
          <span>Memproses...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
