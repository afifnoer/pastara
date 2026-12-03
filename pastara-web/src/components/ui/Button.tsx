import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors select-none active:scale-[0.99] disabled:opacity-55',
  {
    variants: {
      variant: {
        primary: 'bg-[#112B44] text-white hover:bg-[#1A3D5F] active:bg-[#0C2034]',
        emerald: 'bg-[#077A57] text-white hover:bg-[#065F46] active:bg-[#054E3A]',
        apbd: 'bg-[#1E40AF] text-white hover:bg-[#1D4ED8] active:bg-[#1E3A8A]',
        danger: 'bg-[#991B1B] text-white hover:bg-[#7F1D1D] active:bg-[#691717]',
        dangerOutline:
          'border border-[#B91C1C] bg-white text-[#991B1B] hover:bg-[#FEF2F2] active:bg-[#FEE2E2]',
        outline:
          'border border-[#7B8FA6] bg-white text-[#112B44] hover:border-[#112B44] hover:bg-[#F4F7FA] active:bg-[#E2E8F0]',
        subtle: 'bg-[#F4F7FA] text-[#112B44] hover:bg-[#E2E8F0] active:bg-[#CBD5E1]',
        ghost: 'bg-transparent text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44]',
      },
      size: {
        sm: 'min-h-[44px] px-4 text-[14px]',
        md: 'min-h-[46px] px-5 text-[15px]',
        lg: 'min-h-[52px] px-7 text-[16px]',
        icon: 'min-h-[44px] min-w-[44px] p-0',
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
      {isLoading ? 'Memproses...' : children}
    </button>
  );
}
