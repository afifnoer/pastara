import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Plus, X } from 'lucide-react';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { CivicFooter } from '@/components/layout/CivicFooter';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { Button } from '@/components/ui/Button';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isMapFullscreen = location.pathname === '/peta';
  const isWorkspaceRoute = ['/warga', '/admin-unit', '/petugas', '/inspektorat', '/super-admin'].some(
    (p) => location.pathname.startsWith(p),
  );
  const isAuthRoute = ['/masuk', '/login', '/daftar'].some(
    (p) => location.pathname === p || location.pathname.startsWith(`${p}/`),
  );
  const isProfileRoute =
    location.pathname === '/profil' || location.pathname.startsWith('/profil/');
  const hideHeader = isWorkspaceRoute || isAuthRoute || isProfileRoute;
  const hideFooter = isMapFullscreen || isWorkspaceRoute || isAuthRoute || isProfileRoute;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { to: '/', label: 'Beranda', end: true },
    { to: '/peta', label: 'Peta Laporan', end: false },
    { to: '/rapor-opd', label: 'Rapor Dinas', end: false },
    { to: '/lacak', label: 'Lacak Laporan', end: false },
    ...(user ? [{ to: getDefaultRouteForRole(user.role), label: 'Dashboard', end: false }] : []),
  ];

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    navigate('/', { replace: true });
    await logout();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#F4F7FA] text-[#112B44]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-[#112B44] px-4 py-2.5 text-[15px] font-semibold text-white no-underline shadow-md"
      >
        Lewati ke isi utama
      </a>

      {!hideHeader && (
        <header className="sticky top-0 z-30 h-16 border-b border-[#DCE3EC] bg-white">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 2xl:gap-6">
            <Link to="/" className="flex shrink-0 items-center gap-2.5 no-underline">
              <PastaraLogo />
              <span className="hidden h-5 w-px bg-[#DCE3EC] 2xl:inline-block" aria-hidden="true" />
              <span className="hidden text-[14px] font-semibold text-[#425466] 2xl:inline">
                Kab. Cilacap
              </span>
            </Link>

            <nav aria-label="Navigasi utama" className="hidden h-16 min-w-0 items-stretch gap-0.5 2xl:gap-1 lg:flex">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'relative inline-flex items-center px-2.5 text-[14px] font-semibold whitespace-nowrap no-underline transition-colors 2xl:px-3 2xl:text-[15px]',
                      isActive ? 'text-[#112B44]' : 'text-[#425466] hover:text-[#112B44]',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && (
                        <span
                          className="pointer-events-none absolute inset-x-3 bottom-0 h-[3px] rounded-t bg-[#077A57]"
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {(!user || user.role === 'WARGA') && (
              <Button
                size="sm"
                variant="emerald"
                onClick={() => navigate(user ? '/lapor' : '/masuk')}
                className="hidden sm:inline-flex"
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                <span>Buat Laporan</span>
              </Button>
            )}

            {user ? (
              <>
                <NotificationBell />
                <Link
                  to="/profil"
                  className="hidden min-h-[44px] items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white pr-3 pl-2 text-[14px] font-semibold text-[#112B44] no-underline transition-colors hover:bg-[#F4F7FA] sm:inline-flex"
                >
                  <UserAvatar
                    name={user.name}
                    avatarUrl={user.avatarUrl}
                    size="sm"
                    className="h-7 w-7 rounded-full"
                  />
                  <span className="max-w-[120px] truncate xl:max-w-[190px]">{user.name}</span>
                </Link>
                {!isWorkspaceRoute && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleLogout}
                    aria-label="Keluar dari akun"
                    className="hidden sm:inline-flex"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                  </Button>
                )}
              </>
            ) : (
              <Link
                to="/masuk"
                className="hidden min-h-[44px] items-center rounded-lg border border-[#7B8FA6] bg-white px-4 text-[15px] font-semibold text-[#112B44] no-underline transition-colors hover:border-[#112B44] hover:bg-[#F4F7FA] sm:inline-flex"
              >
                Masuk
              </Link>
            )}

            {/* Labeled Menu trigger (avoids bare hamburger icon per antislop-layoutmobile) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3.5 text-[14px] font-semibold text-[#112B44] hover:bg-[#F4F7FA] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              )}
              <span>{mobileMenuOpen ? 'Tutup' : 'Menu'}</span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="space-y-3 border-b border-[#DCE3EC] bg-white px-4 py-4 shadow-md lg:hidden"
          >
            <nav aria-label="Menu seluler" className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-[46px] items-center rounded-lg px-3.5 text-[16px] font-semibold no-underline',
                      isActive ? 'bg-[#ECFDF5] text-[#065F46]' : 'text-[#425466] hover:bg-[#F4F7FA]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex flex-col gap-2.5 border-t border-[#DCE3EC] pt-3">
              {(!user || user.role === 'WARGA') && (
                <Button
                  variant="emerald"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(user ? '/lapor' : '/masuk');
                  }}
                >
                  Buat Laporan
                </Button>
              )}
              {user ? (
                <div className="flex gap-2">
                  <Link
                    to="/profil"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-lg border border-[#7B8FA6] px-3 text-[15px] font-semibold text-[#112B44] no-underline"
                  >
                    <UserAvatar
                      name={user.name}
                      avatarUrl={user.avatarUrl}
                      size="sm"
                      className="h-6 w-6 rounded-full"
                    />
                    <span className="truncate">Profil ({user.name})</span>
                  </Link>
                  <Button variant="dangerOutline" onClick={handleLogout}>
                    Keluar
                  </Button>
                </div>
              ) : (
                <Link
                  to="/masuk"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-[#7B8FA6] text-[15px] font-semibold text-[#112B44] no-underline"
                >
                  Masuk Akun
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
      )}

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {!hideFooter && <CivicFooter />}
    </div>
  );
}
