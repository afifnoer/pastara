import { forwardRef, useState, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/cn';

const fieldBase =
  'w-full rounded-lg border border-[#7B8FA6] bg-white px-3.5 py-2.5 text-[16px] text-[#112B44] placeholder:text-[#5B687A] transition-colors focus:border-[#112B44] focus:outline-none disabled:bg-[#F4F7FA] disabled:text-[#5B687A]';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(fieldBase, 'min-h-[48px]', className)} {...props} />;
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
          className={cn(fieldBase, 'min-h-[48px] pr-12', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          className="absolute inset-y-0 right-1 flex min-w-[44px] items-center justify-center rounded-md border-0 bg-transparent text-[#425466] hover:text-[#112B44]"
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
    return <textarea ref={ref} className={cn(fieldBase, 'min-h-[104px] resize-y', className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(fieldBase, 'min-h-[48px] pr-8', className)}
        {...props}
      >
        {children}
      </select>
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
