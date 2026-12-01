import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-all duration-150 cursor-pointer disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-[#112B44] text-white hover:bg-[#1A3D5F] shadow-[0_1px_2px_rgba(17,43,68,0.16)]',
        emerald: 'bg-[#077A57] text-white hover:bg-[#066346] shadow-[0_1px_2px_rgba(7,122,87,0.18)]',
        apbd: 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]',
        danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
        dangerOutline: 'border border-[#DC2626] bg-white text-[#991B1B] hover:bg-[#FEF2F2]',
        outline: 'border border-[#7B8FA6] bg-white text-[#112B44] hover:border-[#112B44] hover:bg-[#F4F7FA]',
        subtle: 'border border-[#DDE5EE] bg-[#F4F7FA] text-[#112B44] hover:bg-[#EBF1F6]',
        ghost: 'bg-transparent text-[#425466] hover:bg-[#EBF1F6] hover:text-[#112B44]',
      },
      size: {
        default: 'min-h-[44px] px-4.5 py-2.5',
        lg: 'min-h-[48px] px-5.5 py-3 text-[15px]',
        sm: 'min-h-[40px] px-3.5 py-2 text-[13px]',
        icon: 'min-h-[44px] min-w-[44px] p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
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
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />}
      {children}
    </button>
  );
}
