import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Map, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface WorkspaceNavItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon: ReactNode;
  alert?: boolean;
}

interface WorkspaceShellProps<T extends string> {
  roleBadge: string;
  workspaceTitle: string;
  workspaceSubtitle: string;
  unitLabel?: string;
  escrowNotice?: string;
  navItems: WorkspaceNavItem<T>[];
  activeNav: T;
  onSelectNav: (id: T) => void;
  headerAction?: ReactNode;
  children: ReactNode;
}

/**
 * Light Architectural Workspace Shell with Strong Navy & Emerald Brand Identity Card:
 * - Clean white left sidebar (264px) on desktop topped by a crisp Deep Navy (#112B44) Role Identity Card
 * - Active emerald indicator bar (layoutId) + accessible mobile strip
 */
export function WorkspaceShell<T extends string>({
  roleBadge,
  workspaceTitle,
  workspaceSubtitle,
  unitLabel,
  escrowNotice,
  navItems,
  activeNav,
  onSelectNav,
  headerAction,
  children,
}: WorkspaceShellProps<T>) {
  const navGroupId = useId();

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[1440px] flex-col lg:flex-row">
      {/* Light Architectural Left Sidebar with Signature Navy Identity Card */}
      <aside className="hidden w-[264px] shrink-0 flex-col justify-between border-r border-[#DDE5EE] bg-white lg:flex">
        <div className="space-y-4 p-4">
          {/* Signature Civic Deep Navy + Emerald Identity Banner */}
          <div className="relative overflow-clip rounded-xl bg-[#112B44] p-4 text-white">
            <div className="absolute inset-y-0 left-0 w-1 bg-[#0D986E]" aria-hidden="true" />
            <div className="flex items-center gap-2 pl-1.5">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                {roleBadge}
              </span>
            </div>
            {unitLabel && (
              <div className="mt-1.5 pl-1.5 text-[15px] font-bold leading-snug text-white">
                {unitLabel}
              </div>
            )}
          </div>

          <nav aria-label="Menu ruang kerja" className="space-y-1 pt-1">
            {navItems.map((item) => {
              const selected = item.id === activeNav;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
                  aria-current={selected ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors border-0 cursor-pointer',
                    selected
                      ? 'text-[#112B44]'
                      : 'bg-transparent text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44]',
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId={`ws-sidebar-${navGroupId}`}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="pointer-events-none absolute inset-0 rounded-lg bg-[#ECFDF5] ring-1 ring-[#0D986E]/30"
                      aria-hidden="true"
                    />
                  )}
                  {selected && (
                    <motion.span
                      layoutId={`ws-sidebar-bar-${navGroupId}`}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="pointer-events-none absolute top-2 bottom-2 left-0 w-[3.5px] rounded-full bg-[#0D986E]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn('shrink-0', selected ? 'text-[#077A57]' : 'text-[#64748B]')}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={cn(
                        'relative z-10 shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums',
                        item.alert && item.count > 0
                          ? 'bg-[#FEF2F2] text-[#991B1B] ring-1 ring-[#FCA5A5]'
                          : selected
                            ? 'bg-white text-[#077A57] shadow-2xs'
                            : 'bg-[#F4F7FA] text-[#425466]',
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[#DDE5EE] p-4">
          {escrowNotice && (
            <div className="rounded-xl border border-[#0D986E]/25 bg-[#ECFDF5]/60 p-3 text-xs leading-relaxed text-[#425466]">
              <div className="mb-1 inline-flex items-center gap-1.5 font-bold text-[#077A57]">
                <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Escrow Terkunci</span>
              </div>
              <p className="m-0 text-[#112B44]/85">{escrowNotice}</p>
            </div>
          )}
          <div className="flex flex-col gap-0.5 text-xs">
            <Link
              to="/peta"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg px-2.5 font-semibold text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44] no-underline"
            >
              <Map className="h-4 w-4 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
              <span>Buka Peta Cilacap</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg px-2.5 font-semibold text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44] no-underline"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#F4F7FA]">
        {/* Mobile Navy Identity + Light Pill Navigation Rail */}
        <div className="border-b border-[#DDE5EE] bg-white lg:hidden">
          <div className="flex items-center gap-2 bg-[#112B44] px-4 py-2 text-white">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
              {roleBadge}
            </span>
            {unitLabel && <span className="truncate text-xs font-semibold text-white">· {unitLabel}</span>}
          </div>
          <nav
            aria-label="Menu ruang kerja seluler"
            className="flex gap-1.5 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]"
          >
            {navItems.map((item) => {
              const selected = item.id === activeNav;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
                  className={cn(
                    'inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold cursor-pointer transition-colors',
                    selected
                      ? 'border-[#0D986E] bg-[#ECFDF5] text-[#112B44]'
                      : 'border-[#DDE5EE] bg-[#F4F7FA] text-[#425466] hover:bg-[#EBF1F6]',
                  )}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 font-mono text-xs tabular-nums',
                        selected ? 'bg-white text-[#077A57]' : 'bg-white text-[#425466]',
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Workspace Context Header with Emerald Accent Bar */}
        <div className="border-b border-[#DDE5EE] bg-white px-5 py-5 sm:px-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 border-l-[3px] border-l-[#0D986E] pl-3.5 space-y-1">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#112B44]">
                {workspaceTitle}
              </h1>
              <p className="max-w-2xl text-sm text-[#425466] leading-relaxed">
                {workspaceSubtitle}
              </p>
            </div>
            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>
        </div>

        <div className="flex-1 p-5 sm:p-7">{children}</div>
      </div>
    </div>
  );
}
