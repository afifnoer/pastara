import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  EyeOff,
  FileText,
  LayoutDashboard,
  ListChecks,
  Plus,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { pastaraService } from '@/services/pastaraService';

type WargaTab = 'dashboard' | 'own' | 'watched' | 'all';

const TAB_META: Record<WargaTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Warga',
    subtitle:
      'Pantau ringkasan laporan yang Anda kirim, progres penanganan dinas, dan sebaran lokasi secara real-time.',
  },
  own: {
    title: 'Laporan Saya',
    subtitle:
      'Daftar seluruh laporan yang Anda kirimkan beserta status penanganan dan tenggat konfirmasi.',
  },
  watched: {
    title: 'Laporan Dipantau',
    subtitle: 'Pantau perkembangan laporan publik lain di sekitar wilayah Anda yang sedang diikuti.',
  },
  all: {
    title: 'Semua Tiket Saya',
    subtitle: 'Gabungan seluruh laporan yang Anda buat maupun yang sedang Anda pantau.',
  },
};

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
  const currentMeta = TAB_META[tab];

  return (
    <WorkspaceShell
      roleBadge="WARGA PELAPOR"
      unitLabel={user?.name ?? 'Akun Warga'}
      workspaceTitle={currentMeta.title}
      workspaceSubtitle={currentMeta.subtitle}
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
          alert: pendingSignOffTickets.length > 0,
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
        <Button size="sm" variant="primary" onClick={() => navigate('/lapor')}>
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Buat Laporan</span>
        </Button>
      }
    >
      <div className="space-y-5">
        {pendingSignOffTickets.length > 0 && (
          <Alert
            variant="warning"
            title={`${pendingSignOffTickets.length} laporan menunggu konfirmasi Anda`}
            action={
              <Button
                size="sm"
                variant="emerald"
                onClick={() => navigate(`/tiket/${pendingSignOffTickets[0].ticketCode}`)}
              >
                <span>Periksa Sekarang</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </Button>
            }
          >
            Periksa foto hasil perbaikan dalam 72 jam sebelum laporan dinyatakan selesai otomatis.
          </Alert>
        )}

        {query.isLoading ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
            </div>
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <Skeleton className="h-72 w-full rounded-xl xl:col-span-7" />
              <Skeleton className="h-72 w-full rounded-xl xl:col-span-5" />
            </div>
          </div>
        ) : tab === 'dashboard' ? (
          <RoleDashboardOverview
            reports={allRelated}
            categories={categories}
            heading="Ringkasan Laporan Anda"
            subheading="Statistik status, tren harian, kategori terbanyak, dan peta lokasi laporan Anda."
            actionSlot={
              <Button size="sm" variant="secondary" onClick={() => setTab('all')}>
                <span>Lihat Semua Tiket</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </Button>
            }
            onSelectMapReport={(report) => navigate(`/tiket/${report.ticketCode}`)}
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
                      size="xs"
                      variant="emerald"
                      onClick={() => navigate(`/tiket/${report.ticketCode}`)}
                    >
                      Konfirmasi
                    </Button>
                  )}
                {tab === 'watched' && (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => unwatchMut.mutate(report.id)}
                  >
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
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
