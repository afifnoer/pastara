import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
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
    return (
      <div className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-lg font-bold text-[#112B44]">Akses Tidak Diizinkan</h1>
        <p className="mt-2 text-xs text-[#64748B]">
          Akun Anda tidak memiliki izin untuk membuka halaman ini.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
