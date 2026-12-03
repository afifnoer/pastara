import { useId, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface TabsBarProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/**
 * Single-row scrollable accessible tablist (Modern Web Guidance: tabs) with Framer Motion layoutId indicator.
 */
export function TabsBar<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
}: TabsBarProps<T>) {
  const layoutGroup = useId();
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex items-center gap-1 overflow-x-auto border-b border-[#E2E8F0]',
        className,
      )}
    >
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={(e) => {
              onChange(item.id);
              e.currentTarget.scrollIntoView({
                block: 'nearest',
                inline: 'nearest',
              });
            }}
            className={cn(
              'relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 border-0 bg-transparent px-3.5 py-2 text-[13.5px] font-semibold transition-colors cursor-pointer',
              selected ? 'text-[#112B44]' : 'text-[#64748B] hover:text-[#112B44]',
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 font-mono text-[11.5px] tabular-nums',
                  selected ? 'bg-[#EBF1F6] text-[#112B44]' : 'text-[#64748B]',
                )}
              >
                {item.count}
              </span>
            )}
            {selected && (
              <motion.span
                layoutId={`tab-indicator-${layoutGroup}`}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#0D986E]"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] text-[#425466]">
        {icon}
      </div>
      <h2 className="text-base font-bold text-[#112B44]">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-[#64748B] leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
