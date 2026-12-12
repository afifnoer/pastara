import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import type { User } from '@/types/pastara';
import { Skeleton } from '@/components/ui/Input';

interface ProtectedRouteProps {
  allowedRoles?: User['role'][];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/masuk" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const dashboardRoute = getDefaultRouteForRole(user.role);
    return (
      <div className="flex min-h-[70dvh] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#DCE3EC] bg-white p-7 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
            <ShieldAlert className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <h1 className="m-0 font-display text-[20px] font-extrabold text-[#112B44]">
            Akses Tidak Diizinkan
          </h1>
          <p className="mt-2 mb-6 text-[14px] leading-relaxed text-[#425466]">
            Akun Anda tidak memiliki izin untuk membuka halaman ini. Silakan kembali ke ruang kerja sesuai peran akun Anda.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to={dashboardRoute}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#112B44] px-4 text-[14px] font-semibold text-white no-underline transition-colors hover:bg-[#1A3D5F]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Kembali ke Dashboard</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#CBD8E6] bg-white px-4 text-[14px] font-semibold text-[#112B44] no-underline transition-colors hover:border-[#112B44] hover:bg-[#F8FAFC]"
            >
              <Home className="h-4 w-4 text-[#425466]" strokeWidth={1.85} aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
