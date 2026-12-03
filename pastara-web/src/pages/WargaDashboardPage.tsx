import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  EyeOff,
  FileText,
  LayoutDashboard,
  ListChecks,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { pastaraService } from '@/services/pastaraService';

type WargaTab = 'dashboard' | 'own' | 'watched' | 'all';

export default function WargaDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [tab, setTab] = useState<WargaTab>('dashboard');

  const query = useQuery({
    queryKey: ['warga-dashboard'],
    queryFn: () => pastaraService.getWargaDashboard(),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const unwatchMut = useMutation({
    mutationFn: (reportId: string) => pastaraService.toggleWatchReport(reportId),
    onSuccess: () => {
      notify('Anda berhenti memantau laporan ini.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
    },
  });

  const own = useMemo(() => query.data?.own ?? [], [query.data?.own]);
  const watched = useMemo(() => query.data?.watched ?? [], [query.data?.watched]);
  const allRelated = useMemo(() => {
    const map = new Map<string, (typeof own)[number]>();
    own.forEach((r) => map.set(r.id, r));
    watched.forEach((r) => map.set(r.id, r));
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }, [own, watched]);

  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];
  const units = masterQuery.data?.units ?? [];

  const pendingSignOffTickets = own.filter((r) => r.status === 'PENDING_CITIZEN_SIGN_OFF');

  const activeList = tab === 'own' ? own : tab === 'watched' ? watched : allRelated;

  const pageTitle =
    tab === 'dashboard'
      ? 'Dashboard Warga'
      : tab === 'own'
        ? 'Laporan Saya'
        : tab === 'watched'
          ? 'Laporan Dipantau'
          : 'Semua Tiket Saya';

  return (
    <WorkspaceShell
      roleBadge="WARGA PELAPOR"
      unitLabel={user?.name ?? 'Akun Warga'}
      workspaceTitle={pageTitle}
      workspaceSubtitle="Pantau laporan yang Anda kirim, cek peta statusnya, dan konfirmasi saat perbaikan sudah selesai."
      escrowNotice="Hanya Anda sebagai pelapor yang dapat menyetujui penyelesaian laporan atau meminta perbaikan ulang."
      activeNav={tab}
      onSelectNav={setTab}
      navItems={[
        {
          id: 'dashboard',
          group: 'Ringkasan',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'own',
          group: 'Daftar Laporan',
          label: 'Laporan Saya',
          count: own.length,
          icon: <FileText className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'watched',
          group: 'Daftar Laporan',
          label: 'Laporan Dipantau',
          count: watched.length,
          icon: <BookmarkCheck className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'all',
          group: 'Daftar Laporan',
          label: 'Semua Tiket',
          count: allRelated.length,
          icon: <ListChecks className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
      headerAction={
        <Button variant="primary" onClick={() => navigate('/lapor')}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Buat Laporan</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {pendingSignOffTickets.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
                <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="font-display text-[17px] font-bold text-[#92400E]">
                  {pendingSignOffTickets.length} laporan menunggu konfirmasi Anda
                </div>
                <p className="text-[15px] text-[#78350F]">
                  Periksa foto hasil perbaikan dalam 72 jam sebelum laporan selesai otomatis.
                </p>
              </div>
            </div>
            <Button
              variant="emerald"
              onClick={() => navigate(`/tiket/${pendingSignOffTickets[0].ticketCode}`)}
            >
              Periksa Sekarang
            </Button>
          </div>
        )}

        {query.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        ) : tab === 'dashboard' ? (
          <RoleDashboardOverview
            reports={allRelated}
            categories={categories}
            heading="Ringkasan Laporan Anda"
            subheading="Grafik jumlah laporan berdasarkan kategori dan peta titik status laporan Anda."
            actionSlot={
              <Button variant="outline" onClick={() => setTab('all')}>
                Lihat Semua Tiket
              </Button>
            }
          />
        ) : (
          <ReportsTable
            reports={activeList}
            categories={categories}
            districts={districts}
            villages={villages}
            units={units}
            showUnitColumn
            emptyMessage={
              tab === 'own'
                ? 'Anda belum membuat laporan. Klik "Buat Laporan" untuk mulai melapor.'
                : 'Belum ada laporan yang Anda pantau.'
            }
            renderRowAction={(report) => (
              <>
                {report.status === 'PENDING_CITIZEN_SIGN_OFF' &&
                  report.reporterId === user?.id && (
                    <Button
                      size="sm"
                      variant="emerald"
                      onClick={() => navigate(`/tiket/${report.ticketCode}`)}
                    >
                      Konfirmasi
                    </Button>
                  )}
                {tab === 'watched' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => unwatchMut.mutate(report.id)}
                  >
                    <EyeOff className="h-4 w-4" />
                    <span>Berhenti</span>
                  </Button>
                )}
              </>
            )}
          />
        )}
      </div>
    </WorkspaceShell>
  );
}
