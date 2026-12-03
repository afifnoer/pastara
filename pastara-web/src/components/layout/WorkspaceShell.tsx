import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Map, Menu, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

export interface WorkspaceNavItem<T extends string = string> {
  id: T;
  label: string;
  group?: string;
  count?: number;
  icon: ReactNode;
  alert?: boolean;
}

interface WorkspaceShellProps<T extends string = string> {
  roleBadge: string;
  unitLabel?: string;
  workspaceTitle: string;
  workspaceSubtitle?: string;
  escrowNotice?: string;
  navItems: WorkspaceNavItem<T>[];
  activeNav: T;
  onSelectNav: (id: T) => void;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function WorkspaceShell<T extends string = string>({
  roleBadge,
  unitLabel,
  workspaceTitle,
  workspaceSubtitle,
  escrowNotice,
  navItems,
  activeNav,
  onSelectNav,
  headerAction,
  children,
}: WorkspaceShellProps<T>) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  const handleLogout = async () => {
    await logout();
    setSheetOpen(false);
    navigate('/');
  };

  const groupedItems = navItems.reduce<{ group: string; items: WorkspaceNavItem<T>[] }[]>(
    (acc, item) => {
      const g = item.group ?? 'Menu Utama';
      const existing = acc.find((entry) => entry.group === g);
      if (existing) existing.items.push(item);
      else acc.push({ group: g, items: [item] });
      return acc;
    },
    [],
  );

  const renderNavList = (closeOnSelect = false) => (
    <nav aria-label="Menu ruang kerja" className="space-y-4">
      {groupedItems.map(({ group, items }) => (
        <div key={group} className="space-y-1">
          <div className="px-3 text-[12px] font-bold tracking-wide text-[#5B687A] uppercase">
            {group}
          </div>
          {items.map((item) => {
            const selected = item.id === activeNav;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectNav(item.id);
                  if (closeOnSelect) setSheetOpen(false);
                }}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border-0 px-3.5 py-2 text-left text-[15px] font-semibold transition-colors',
                  selected
                    ? 'bg-[#ECFDF5] text-[#065F46] ring-1 ring-[#077A57]/30'
                    : 'bg-transparent text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44]',
                )}
              >
                {selected && (
                  <span
                    className="pointer-events-none absolute top-2 bottom-2 left-0 w-[3.5px] rounded-r bg-[#077A57]"
                    aria-hidden="true"
                  />
                )}
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn('shrink-0', selected ? 'text-[#077A57]' : 'text-[#5B687A]')}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={cn(
                      'shrink-0 rounded px-2 py-0.5 font-mono text-[12px] font-bold tabular-nums',
                      item.alert && item.count > 0
                        ? 'bg-[#FEF2F2] text-[#991B1B] ring-1 ring-[#FCA5A5]'
                        : selected
                          ? 'bg-white text-[#065F46]'
                          : 'bg-[#F4F7FA] text-[#425466]',
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#F4F7FA] lg:flex-row">
      {/* Full-height 100% Sticky Left Sidebar (Desktop) without top public navbar */}
      <aside className="hidden w-[276px] shrink-0 flex-col border-r border-[#DCE3EC] bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-[#DCE3EC] px-4 py-4">
          <Link to="/" className="flex items-center gap-2.5 no-underline">
            <PastaraLogo compact />
          </Link>
          <span className="text-[12px] font-semibold text-[#5B687A]">Cilacap</span>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div className="rounded-xl bg-[#112B44] p-4 text-white">
            <div className="font-mono text-[12px] font-bold tracking-wider text-[#34D399] uppercase">
              {roleBadge}
            </div>
            {unitLabel && (
              <div className="mt-1 text-[16px] font-bold leading-snug text-white">{unitLabel}</div>
            )}
          </div>

          {renderNavList(false)}
        </div>

        <div className="shrink-0 space-y-2.5 border-t border-[#DCE3EC] bg-white p-3.5">
          {escrowNotice && (
            <div className="rounded-lg border border-[#077A57]/25 bg-[#ECFDF5] p-2.5 text-[12px] leading-snug text-[#112B44]">
              <div className="mb-0.5 inline-flex items-center gap-1.5 font-bold text-[#065F46]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Aturan Konfirmasi Warga</span>
              </div>
              <p className="m-0">{escrowNotice}</p>
            </div>
          )}

          <div className="flex items-center gap-2 text-[13px]">
            <Link
              to="/peta"
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F4F7FA] px-2 font-semibold text-[#112B44] no-underline hover:bg-[#E2E8F0]"
            >
              <Map className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={1.85} aria-hidden="true" />
              <span>Peta</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F4F7FA] px-2 font-semibold text-[#112B44] no-underline hover:bg-[#E2E8F0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 text-[14px] font-bold text-[#991B1B] transition-colors hover:bg-[#FEE2E2]"
          >
            <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Keluar (Logout)</span>
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet Workspace Header Bar */}
      <div className="sticky top-0 z-30 border-b border-[#DCE3EC] bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="shrink-0 no-underline">
              <PastaraLogo compact />
            </Link>
            <div className="hidden min-w-0 border-l border-[#DCE3EC] pl-3 sm:block">
              <div className="font-mono text-[11px] font-bold tracking-wider text-[#077A57] uppercase">
                {roleBadge}
              </div>
              {unitLabel && (
                <div className="truncate text-[14px] font-bold text-[#112B44]">{unitLabel}</div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {user && <NotificationBell />}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#7B8FA6] bg-white px-3 text-[14px] font-semibold text-[#112B44]"
            >
              <Menu className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="hidden min-h-[44px] items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 text-[14px] font-bold text-[#991B1B] sm:inline-flex"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>

      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi ruang kerja"
        >
          <div
            className="fixed inset-0 bg-[#112B44]/50"
            onClick={() => setSheetOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-[290px] max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#DCE3EC] px-4 py-3.5">
              <PastaraLogo compact />
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup menu ruang kerja"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE3EC] bg-white text-[#112B44]"
              >
                <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">{renderNavList(true)}</div>
            <div className="space-y-2 border-t border-[#DCE3EC] p-4">
              <div className="flex gap-2 text-[13px]">
                <Link
                  to="/peta"
                  onClick={() => setSheetOpen(false)}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F4F7FA] font-semibold text-[#112B44] no-underline"
                >
                  <Map className="h-3.5 w-3.5 text-[#077A57]" aria-hidden="true" />
                  <span>Peta</span>
                </Link>
                <Link
                  to="/"
                  onClick={() => setSheetOpen(false)}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F4F7FA] font-semibold text-[#112B44] no-underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Beranda</span>
                </Link>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[14px] font-bold text-[#991B1B]"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Keluar (Logout)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (100% full remaining width) */}
      <div className="min-w-0 flex-1 bg-[#F4F7FA]">
        <div className="border-b border-[#DCE3EC] bg-white px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h1 className="fluid-section-title m-0 font-display font-extrabold text-[#112B44]">
                {workspaceTitle}
              </h1>
              {workspaceSubtitle && (
                <p className="m-0 text-[15px] leading-relaxed text-[#425466]">
                  {workspaceSubtitle}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {headerAction}
              {user && (
                <div className="hidden items-center gap-2 lg:flex">
                  <NotificationBell />
                  <Link
                    to="/profil"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3.5 text-[14px] font-semibold text-[#112B44] no-underline transition-colors hover:bg-[#F4F7FA]"
                  >
                    <UserIcon className="h-4 w-4 text-[#425466]" strokeWidth={1.85} aria-hidden="true" />
                    <span className="max-w-[180px] truncate">{user.name}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="w-full px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </div>
    </div>
  );
}
