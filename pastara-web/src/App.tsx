import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Skeleton } from '@/components/ui/Input';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';

// Lazy-loaded routes for lean initial bundle & LCP < 2.5s (NFR-002)
const HomePage = lazy(() => import('@/pages/HomePage'));
const PublicPortalPage = lazy(() => import('@/pages/PublicPortalPage'));
const ScorecardPage = lazy(() => import('@/pages/ScorecardPage'));
const TrackTicketPage = lazy(() => import('@/pages/TrackTicketPage'));
const TicketDetailPage = lazy(() => import('@/pages/TicketDetailPage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const CreateReportPage = lazy(() => import('@/pages/CreateReportPage'));
const WargaDashboardPage = lazy(() => import('@/pages/WargaDashboardPage'));
const AdminUnitPage = lazy(() => import('@/pages/AdminUnitPage'));
const PetugasPage = lazy(() => import('@/pages/PetugasPage'));
const InspektoratPage = lazy(() => import('@/pages/InspektoratPage'));
const SuperAdminPage = lazy(() => import('@/pages/SuperAdminPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
    },
  },
});

function PageFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-6">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppShell>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    {/* Editorial Civic Beranda & Public Portal (M02 — No Login Required) */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/peta" element={<PublicPortalPage />} />
                    <Route path="/rapor-opd" element={<ScorecardPage />} />
                    <Route path="/lacak" element={<TrackTicketPage />} />
                    <Route path="/tiket/:code" element={<TicketDetailPage />} />

                    {/* Official Auth (M01) */}
                    <Route path="/masuk" element={<LoginPage />} />
                    <Route path="/login" element={<Navigate to="/masuk" replace />} />
                    <Route path="/daftar" element={<RegisterPage />} />
                    <Route
                      path="/profil"
                      element={
                        <ProtectedRoute>
                          <ProfilePage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Citizen Reporting & Dashboard (M03, M06) */}
                    <Route
                      path="/warga"
                      element={
                        <ProtectedRoute allowedRoles={['WARGA']}>
                          <WargaDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/lapor"
                      element={
                        <ProtectedRoute allowedRoles={['WARGA']}>
                          <CreateReportPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Admin Unit (M04) */}
                    <Route
                      path="/admin-unit"
                      element={
                        <ProtectedRoute allowedRoles={['ADMIN_UNIT']}>
                          <AdminUnitPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Petugas Lapangan (M05) */}
                    <Route
                      path="/petugas"
                      element={
                        <ProtectedRoute allowedRoles={['PETUGAS']}>
                          <PetugasPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Inspektorat (M08) */}
                    <Route
                      path="/inspektorat"
                      element={
                        <ProtectedRoute allowedRoles={['INSPEKTORAT']}>
                          <InspektoratPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Super Admin (M11) */}
                    <Route
                      path="/super-admin"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                          <SuperAdminPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </AppShell>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
