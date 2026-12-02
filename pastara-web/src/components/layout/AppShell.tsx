import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, LogOut, Menu, Plus, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { PastaraLogo } from '@/components/brand/PastaraLogo';
import { CivicFooter } from '@/components/layout/CivicFooter';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { Button } from '@/components/ui/Button';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

const ROLE_LABELS = {
  WARGA: 'Warga',
  ADMIN_UNIT: 'Admin Unit',
  PETUGAS: 'Petugas Lapangan',
  INSPEKTORAT: 'Inspektorat',
  SUPER_ADMIN: 'Super Admin',
} as const;

const WORKSPACE_PREFIXES = ['/warga', '/admin-unit', '/petugas', '/inspektorat', '/super-admin'];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHomePage = location.pathname === '/';
  const isMapFullViewport = location.pathname === '/peta';
  const isWorkspaceRoute = WORKSPACE_PREFIXES.some((p) => location.pathname.startsWith(p));
  const hideFooter =
    isMapFullViewport ||
    isWorkspaceRoute ||
    location.pathname === '/masuk' ||
    location.pathname === '/daftar';

  // Hide the top utility ribbon on Beranda (for a clean, focused Hero), full-viewport /peta, and workspaces
  const showCivicRibbon = !isHomePage && !isMapFullViewport && !isWorkspaceRoute;

  const navLinks = [
    { to: '/', label: 'Beranda', end: true },
    { to: '/peta', label: 'Peta Cilacap', end: false },
    { to: '/rapor-opd', label: 'Rapor OPD', end: false },
    { to: '/lacak', label: 'Lacak Tiket', end: false },
    ...(user
      ? [
          {
            to: getDefaultRouteForRole(user.role),
            label: user.role === 'WARGA' ? 'Laporan Saya' : 'Ruang Kerja',
            end: false,
          },
        ]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#F4F7FA] text-[#112B44]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-[#112B44] px-4 py-2.5 text-sm font-semibold text-white shadow-lg no-underline"
      >
        Lewati ke konten utama
      </a>

      {/* Top Civic Utility Ribbon (Signature Deep Navy #112B44 + Emerald #0D986E brand anchor) */}
      {showCivicRibbon && (
        <div className="border-b border-[#1A3D5F] bg-[#112B44] text-white">
          <div className="mx-auto flex min-h-[36px] max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-xs sm:px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#D6E4F0]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" aria-hidden="true" />
                <span>Kabupaten Cilacap · 24 Kecamatan Terhubung</span>
              </span>
              <span className="hidden text-white/30 md:inline" aria-hidden="true">
                |
              </span>
              <span className="hidden items-center gap-1.5 md:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" strokeWidth={2} aria-hidden="true" />
                <span>Escrow Citizen Sign-Off 72 Jam Aktif</span>
              </span>
            </div>

            <Link
              to="/lacak"
              className="inline-flex items-center gap-1 font-semibold text-[#34D399] hover:text-white no-underline transition-colors"
            >
              <span>Punya Token Rahasia? Lacak di sini</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 h-16 border-b border-[#DDE5EE] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4 lg:gap-5">
            <Link to="/" className="flex shrink-0 items-center gap-2.5 no-underline">
              <PastaraLogo />
              <span className="hidden h-5 w-px bg-[#DDE5EE] xl:inline-block" aria-hidden="true" />
              <span className="hidden text-xs font-semibold tracking-wide text-[#425466] xl:inline">
                Kabupaten Cilacap
              </span>
            </Link>

            <nav aria-label="Utama" className="hidden md:flex h-16 min-w-0 items-stretch gap-0.5 lg:gap-1">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'relative inline-flex items-center whitespace-nowrap px-2.5 lg:px-3 text-sm font-semibold no-underline transition-colors',
                      isActive ? 'text-[#112B44]' : 'text-[#425466] hover:text-[#112B44]',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="header-active-nav"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-[#0D986E]"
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
                  className="hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#DDE5EE] bg-[#F4F7FA] px-3 text-sm font-semibold text-[#112B44] hover:bg-[#EBF1F6] no-underline transition-colors"
                >
                  <UserIcon className="h-4 w-4 text-[#425466]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="max-w-[130px] truncate">{user.name}</span>
                </Link>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleLogout}
                  aria-label="Keluar dari akun"
                  className="hidden sm:inline-flex"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/masuk"
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#112B44]/30 bg-white px-4 text-sm font-semibold text-[#112B44] hover:border-[#112B44] hover:bg-[#F4F7FA] no-underline transition-colors"
                >
                  Masuk
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DDE5EE] text-[#112B44] md:hidden cursor-pointer bg-white"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-[#DDE5EE] bg-white px-4 py-4 md:hidden space-y-3 shadow-lg">
            <nav aria-label="Menu seluler" className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'min-h-[44px] flex items-center rounded-lg px-3.5 text-sm font-semibold no-underline',
                      isActive ? 'bg-[#ECFDF5] text-[#112B44]' : 'text-[#425466]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="flex flex-col gap-2 border-t border-[#DDE5EE] pt-3">
              {(!user || user.role === 'WARGA') && (
                <Button
                  variant="emerald"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(user ? '/lapor' : '/masuk');
                  }}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  <span>Buat Laporan</span>
                </Button>
              )}
              {user ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/profil');
                    }}
                  >
                    Profil ({ROLE_LABELS[user.role]})
                  </Button>
                  <Button variant="ghost" onClick={handleLogout}>
                    Keluar
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/masuk');
                  }}
                >
                  Masuk / Daftar
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {!hideFooter && <CivicFooter />}
    </div>
  );
}
