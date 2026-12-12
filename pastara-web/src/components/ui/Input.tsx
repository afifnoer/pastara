import { forwardRef, useState, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/cn';

const fieldBase =
  'w-full rounded-lg border border-[#7B8FA6] bg-white px-3.5 py-2 text-[14.5px] text-[#112B44] shadow-2xs placeholder:text-[#64748B] transition-all focus:border-[#112B44] focus:ring-3 focus:ring-[#112B44]/10 focus:outline-none disabled:bg-[#F4F7FA] disabled:text-[#64748B]';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(fieldBase, 'min-h-[42px]', className)} {...props} />;
  },
);

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function PasswordInput({ className, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <div className="relative w-full">
        <input
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={cn(fieldBase, 'min-h-[42px] pr-11', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          className="absolute inset-y-0 right-1 flex min-w-[40px] items-center justify-center rounded-md border-0 bg-transparent text-[#425466] hover:text-[#112B44]"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          )}
        </button>
      </div>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(fieldBase, 'min-h-[100px] resize-y py-2.5', className)} {...props} />;
  },
);

const WRAPPER_SIZE_TOKEN = /^(?:(?:sm|md|lg|xl|2xl):)?(?:w-|min-w-|max-w-|flex-|shrink-|grow-)/;

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    const tokens = (className ?? '').split(/\s+/).filter(Boolean);
    const wrapperClasses = tokens.filter((t) => WRAPPER_SIZE_TOKEN.test(t));
    const selectClasses = tokens.filter((t) => !WRAPPER_SIZE_TOKEN.test(t));
    const hasCustomWidth = wrapperClasses.some((t) => /^(?:(?:sm|md|lg|xl|2xl):)?w-/.test(t));

    return (
      <div className={cn('relative', hasCustomWidth ? '' : 'w-full', wrapperClasses)}>
        <select
          ref={ref}
          className={cn(
            fieldBase,
            'pastara-select min-h-[42px] w-full appearance-none overflow-hidden text-ellipsis whitespace-nowrap pr-10',
            selectClasses,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#425466]"
          strokeWidth={1.85}
          aria-hidden="true"
        />
      </div>
    );
  },
);

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-[14px] font-semibold text-[#991B1B]">
      {message}
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Memuat data"
      className={cn('animate-pulse rounded-lg bg-[#E2E8F0]', className)}
    />
  );
}
