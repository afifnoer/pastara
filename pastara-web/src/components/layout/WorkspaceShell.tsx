import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  LogOut,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

const SIDEBAR_STORAGE_KEY = 'pastara_sidebar_collapsed';
const ESCROW_NOTICE_STORAGE_KEY = 'pastara_escrow_notice_expanded';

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

function formatRoleLabel(roleBadge: string): string {
  return roleBadge
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? `${w[0].toUpperCase()}${w.slice(1)}` : ''))
    .join(' ');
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
  const escrowNoticeButtonId = useId();
  const escrowNoticePanelId = useId();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [escrowNoticeOpen, setEscrowNoticeOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ESCROW_NOTICE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const toggleEscrowNotice = () => {
    setEscrowNoticeOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ESCROW_NOTICE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  const handleLogout = async () => {
    setSheetOpen(false);
    navigate('/', { replace: true });
    await logout();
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

  const activeItem = navItems.find((item) => item.id === activeNav);
  const roleTitleCase = formatRoleLabel(roleBadge);

  const renderNavList = (isCollapsed: boolean, closeOnSelect = false) => (
    <nav aria-label="Menu ruang kerja" className={cn(isCollapsed ? 'space-y-3' : 'space-y-5')}>
      {groupedItems.map(({ group, items }, groupIndex) => (
        <div key={group} className="space-y-1">
          {isCollapsed ? (
            groupIndex > 0 && <div className="mx-2 my-2 border-t border-[#EEF2F6]" aria-hidden="true" />
          ) : (
            <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
              {group}
            </div>
          )}

          {items.map((item) => {
            const selected = item.id === activeNav;
            const hasAlertCount = Boolean(item.alert && item.count && item.count > 0);

            if (isCollapsed) {
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.count !== undefined ? `${item.label} (${item.count})` : item.label}
                  aria-label={item.label}
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => {
                    onSelectNav(item.id);
                    if (closeOnSelect) setSheetOpen(false);
                  }}
                  className={cn(
                    'relative mx-auto flex h-10 w-10 items-center justify-center rounded-lg border-0 transition-colors',
                    selected
                      ? 'bg-[#ECFDF5] text-[#065F46] ring-1 ring-[#077A57]/25'
                      : 'bg-transparent text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44]',
                  )}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  {hasAlertCount && (
                    <span
                      className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-white"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            }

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
                  'relative flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg border-0 px-2.5 py-2 text-left text-[13.5px] font-semibold transition-colors',
                  selected
                    ? 'bg-[#ECFDF5]/90 text-[#065F46]'
                    : 'bg-transparent text-[#425466] hover:bg-[#F4F7FA] hover:text-[#112B44]',
                )}
              >
                {selected && (
                  <span
                    className="pointer-events-none absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-[#077A57]"
                    aria-hidden="true"
                  />
                )}
                <span className="flex min-w-0 items-center gap-2.5 pl-0.5">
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
                      'shrink-0 rounded-full px-2 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums',
                      hasAlertCount
                        ? 'bg-[#FEF2F2] text-[#991B1B] ring-1 ring-[#FECACA]'
                        : selected
                          ? 'bg-white text-[#065F46] ring-1 ring-[#A7F3D0]'
                          : 'bg-[#F1F5F9] text-[#475569]',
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
    <div className="flex min-h-dvh w-full bg-[#F8FAFC] text-[#112B44]">
      {/* Collapsible Full-Height Sticky Desktop Sidebar */}
      <aside
        aria-label="Navigasi samping"
        className={cn(
          'hidden shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-hidden',
          collapsed ? 'w-[72px]' : 'w-[256px]',
        )}
      >
        {/* Brand Row matching 56px Topbar */}
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-[#E2E8F0]',
            collapsed ? 'justify-center px-2' : 'justify-between px-4',
          )}
        >
          <Link
            to="/"
            aria-label="Beranda PASTARA"
            className="flex items-center gap-2 no-underline"
          >
            <PastaraLogo compact iconOnly={collapsed} />
          </Link>
          {!collapsed && (
            <span className="rounded-md bg-[#F4F7FA] px-2 py-0.5 text-[11px] font-semibold text-[#64748B]">
              Cilacap
            </span>
          )}
        </div>

        {/* Workspace Navigation */}
        <div
          className={cn(
            'sidebar-scroll min-h-0 flex-1 overflow-y-auto',
            collapsed ? 'px-2 py-3.5' : 'px-3 py-4',
          )}
        >
          {renderNavList(collapsed, false)}
        </div>

        {/* Calm Sidebar Footer */}
        <div
          className={cn(
            'shrink-0 border-t border-[#E2E8F0] bg-white',
            collapsed ? 'space-y-2 p-2.5' : 'space-y-2.5 p-3',
          )}
        >
          {!collapsed && escrowNotice && (
            <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[12px] leading-relaxed text-[#425466]">
              <button
                id={escrowNoticeButtonId}
                type="button"
                onClick={toggleEscrowNotice}
                aria-expanded={escrowNoticeOpen}
                aria-controls={escrowNoticePanelId}
                className="flex w-full items-center justify-between gap-2 border-0 bg-transparent px-2.5 py-2 text-left font-semibold text-[#112B44] transition-colors hover:bg-[#F1F5F9]/80 focus-visible:ring-2 focus-visible:ring-[#077A57]/40 focus-visible:outline-none focus-visible:ring-inset"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-[#077A57]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span className="truncate">Konfirmasi Warga</span>
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform duration-200',
                    escrowNoticeOpen && 'rotate-180',
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence initial={false}>
                {escrowNoticeOpen && (
                  <motion.div
                    id={escrowNoticePanelId}
                    role="region"
                    aria-labelledby={escrowNoticeButtonId}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="overflow-hidden"
                  >
                    <div className="border-t border-[#E2E8F0]/80 px-2.5 pt-2 pb-2.5">
                      <p className="m-0">{escrowNotice}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {collapsed ? (
            <div className="flex flex-col items-center gap-1">
              <Link
                to="/peta"
                title="Peta Laporan"
                aria-label="Peta Laporan"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#425466] no-underline transition-colors hover:bg-[#F4F7FA] hover:text-[#112B44]"
              >
                <Map className="h-4 w-4 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link
                to="/"
                title="Kembali ke Beranda"
                aria-label="Kembali ke Beranda"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#425466] no-underline transition-colors hover:bg-[#F4F7FA] hover:text-[#112B44]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Keluar"
                aria-label="Keluar"
                className="flex h-9 w-9 items-center justify-center rounded-lg border-0 bg-transparent text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#991B1B]"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5 text-[12.5px]">
                <Link
                  to="/peta"
                  className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2 font-semibold text-[#425466] no-underline transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#112B44]"
                >
                  <Map className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Peta</span>
                </Link>
                <Link
                  to="/"
                  className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2 font-semibold text-[#425466] no-underline transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#112B44]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Beranda</span>
                </Link>
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-[#425466] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Mobile & Tablet Navigation Drawer */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi ruang kerja"
        >
          <div
            className="fixed inset-0 bg-[#112B44]/40 backdrop-blur-[2px]"
            onClick={() => setSheetOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-4">
              <PastaraLogo compact />
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup menu ruang kerja"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#425466] hover:bg-[#F8FAFC] hover:text-[#112B44]"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
              {renderNavList(false, true)}
            </div>

            <div className="space-y-2 border-t border-[#E2E8F0] p-3.5">
              <div className="grid grid-cols-2 gap-1.5 text-[13px]">
                <Link
                  to="/peta"
                  onClick={() => setSheetOpen(false)}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white font-semibold text-[#425466] no-underline"
                >
                  <Map className="h-3.5 w-3.5 text-[#077A57]" aria-hidden="true" />
                  <span>Peta</span>
                </Link>
                <Link
                  to="/"
                  onClick={() => setSheetOpen(false)}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white font-semibold text-[#425466] no-underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Beranda</span>
                </Link>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[13.5px] font-semibold text-[#991B1B]"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right Column: Sticky SaaS Topbar + Main Content Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 56px Topbar */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              aria-label="Buka menu navigasi"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[13px] font-semibold text-[#112B44] shadow-2xs hover:bg-[#F8FAFC] lg:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
              title={collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#425466] shadow-2xs transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#112B44] lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <span className="hidden h-4 w-px bg-[#E2E8F0] sm:inline-block" aria-hidden="true" />

            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="m-0 flex list-none items-center gap-1.5 p-0 text-[13px]">
                <li className="hidden shrink-0 font-medium text-[#64748B] sm:inline">
                  {roleTitleCase}
                </li>
                {activeItem?.group && (
                  <>
                    <li className="hidden text-[#94A3B8] md:inline" aria-hidden="true">
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </li>
                    <li className="hidden shrink-0 font-medium text-[#64748B] md:inline">
                      {activeItem.group}
                    </li>
                  </>
                )}
                <li className="hidden text-[#94A3B8] sm:inline" aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </li>
                <li
                  aria-current="page"
                  className="truncate font-semibold text-[#112B44]"
                >
                  {activeItem?.label ?? workspaceTitle}
                </li>
              </ol>
            </nav>
          </div>

          {/* Right Utilities: Notification + User Profile Pill */}
          <div className="flex shrink-0 items-center gap-2">
            {user && <NotificationBell />}

            {user && (
              <Link
                to="/profil"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white pr-3 pl-1.5 text-[13px] font-semibold text-[#112B44] no-underline shadow-2xs transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
              >
                <UserAvatar name={user.name ?? unitLabel} avatarUrl={user.avatarUrl} size="sm" />
                <span className="hidden max-w-[150px] truncate sm:inline">{user.name}</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page Content Canvas */}
        <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {/* Page Header Band */}
          <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 space-y-1">
              <h1 className="m-0 font-display text-[22px] font-extrabold tracking-[-0.025em] text-[#112B44] sm:text-[24px]">
                {workspaceTitle}
              </h1>
              {workspaceSubtitle && (
                <p className="m-0 max-w-3xl text-[14px] leading-relaxed text-[#64748B]">
                  {workspaceSubtitle}
                </p>
              )}
            </div>

            {headerAction && <div className="flex shrink-0 items-center gap-2">{headerAction}</div>}
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
