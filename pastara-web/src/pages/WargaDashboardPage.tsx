import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  EyeOff,
  FileText,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import {
  ReportsTable,
  type ReportsTableServerMode,
  type ReportsTableSortOption,
} from '@/components/tickets/ReportsTable';
import { TableActionButton, TableDetailLink } from '@/components/tickets/TableActionButtons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { useToast } from '@/components/ui/Toast';
import { countReportsByStatusGroup, type StatusGroupKey } from '@/config/statuses';
import { useAuth } from '@/context/AuthContext';
import { buildTicketLinkState, useTabSearchParam } from '@/lib/navigation';
import { formatWib } from '@/lib/sla';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type BackendStatusGroup } from '@/types/pastara';

const WARGA_TABS = ['dashboard', 'own', 'watched', 'all'] as const;

type WargaTab = (typeof WARGA_TABS)[number];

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
  const location = useLocation();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [tab, setTab] = useTabSearchParam(WARGA_TABS, 'dashboard');
  const [drillFilter, setDrillFilter] = useState<StatusGroupKey>('ALL');
  const [tableKey, setTableKey] = useState(0);
  const [serverSearch, setServerSearch] = useState('');
  const [serverStatusGroup, setServerStatusGroup] = useState<StatusGroupKey>('ALL');
  const [serverSort, setServerSort] = useState<ReportsTableSortOption>('newest');
  const [serverPage, setServerPage] = useState(1);
  const [serverPageSize, setServerPageSize] = useState(10);

  const liveMode = isLiveApiMode();
  const isServerTab = liveMode && (tab === 'own' || tab === 'watched');

  const query = useQuery({
    queryKey: ['warga-dashboard'],
    queryFn: () => pastaraService.getWargaDashboard(),
  });

  const overviewQuery = useQuery({
    queryKey: ['dashboard-overview', user?.id],
    queryFn: () => pastaraService.getDashboardOverview(10),
    enabled: Boolean(user),
  });

  const citizenTabQuery = useQuery({
    queryKey: [
      'citizen-reports',
      tab === 'watched' ? 'watching' : 'mine',
      { serverSearch, serverStatusGroup, serverSort, serverPage, serverPageSize },
    ],
    queryFn: () =>
      pastaraService.listCitizenReports({
        tab: tab === 'watched' ? 'watching' : 'mine',
        q: serverSearch || undefined,
        statusGroup:
          serverStatusGroup !== 'ALL' ? (serverStatusGroup as BackendStatusGroup) : undefined,
        sort: serverSort === 'oldest' ? 'oldest' : 'newest',
        page: serverPage,
        perPage: serverPageSize,
      }),
    enabled: isServerTab,
    placeholderData: keepPreviousData,
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const unwatchMut = useMutation({
    mutationFn: (reportId: string) => pastaraService.toggleWatchReport(reportId, false),
    onSuccess: () => {
      notify('Anda berhenti memantau laporan ini.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
    },
    onError: (err) => {
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui pemantauan.', 'error');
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

  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? 'Cilacap';

  const pendingSignOffTickets = own.filter((r) => r.status === 'PENDING_CITIZEN_SIGN_OFF');
  const recentReports = allRelated.slice(0, 4);
  const activeList = isServerTab
    ? (citizenTabQuery.data?.reports ?? (tab === 'own' ? own : watched))
    : tab === 'own'
      ? own
      : tab === 'watched'
        ? watched
        : allRelated;
  const currentMeta = TAB_META[tab];

  const handleNavChange = (nextTab: WargaTab) => {
    setTab(nextTab);
    setDrillFilter('ALL');
    setServerSearch('');
    setServerStatusGroup('ALL');
    setServerSort('newest');
    setServerPage(1);
    setTableKey((k) => k + 1);
  };

  const handleDrillDown = (group: StatusGroupKey) => {
    setDrillFilter(group);
    setServerStatusGroup(group);
    setServerPage(1);
    setTableKey((k) => k + 1);
    setTab('all');
  };

  const serverStatusCounts = useMemo(
    () => (tab === 'own' ? countReportsByStatusGroup(own) : tab === 'watched' ? countReportsByStatusGroup(watched) : undefined),
    [tab, own, watched],
  );

  const serverMode: ReportsTableServerMode | undefined = isServerTab
    ? {
        meta: citizenTabQuery.data?.meta ?? {
          currentPage: serverPage,
          lastPage: 1,
          perPage: serverPageSize,
          total: activeList.length,
        },
        search: serverSearch,
        statusGroup: serverStatusGroup,
        sortBy: serverSort,
        pageSize: serverPageSize,
        isLoading: citizenTabQuery.isFetching,
        statusCounts: serverStatusCounts,
        onSearchChange: (nextQ) => {
          setServerSearch(nextQ);
          setServerPage(1);
        },
        onStatusGroupChange: (nextGroup) => {
          setServerStatusGroup(nextGroup);
          setServerPage(1);
        },
        onSortChange: (nextSort) => {
          setServerSort(nextSort);
          setServerPage(1);
        },
        onPageChange: setServerPage,
        onPageSizeChange: (nextSize) => {
          setServerPageSize(nextSize);
          setServerPage(1);
        },
      }
    : undefined;

  return (
    <WorkspaceShell
      roleBadge="WARGA PELAPOR"
      unitLabel={user?.name ?? 'Akun Warga'}
      workspaceTitle={currentMeta.title}
      workspaceSubtitle={currentMeta.subtitle}
      escrowNotice="Hanya Anda sebagai pelapor yang dapat menyetujui penyelesaian laporan atau meminta perbaikan ulang."
      activeNav={tab}
      onSelectNav={handleNavChange}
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
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void query.refetch();
              void overviewQuery.refetch();
              if (isServerTab) void citizenTabQuery.refetch();
            }}
            aria-label="Muat ulang data dashboard"
            title="Muat ulang data"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#425466] ${query.isFetching || overviewQuery.isFetching || citizenTabQuery.isFetching ? 'motion-safe:animate-spin' : ''}`}
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Muat Ulang</span>
          </Button>
          <Button size="sm" variant="primary" onClick={() => navigate('/lapor')}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Buat Laporan</span>
          </Button>
        </div>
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
                onClick={() =>
                  navigate(`/tiket/${pendingSignOffTickets[0].ticketCode}`, {
                    state: buildTicketLinkState(location),
                  })
                }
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
          <div className="space-y-5">
            <RoleDashboardOverview
              reports={allRelated}
              categories={categories}
              overview={overviewQuery.data}
              heading="Ringkasan Laporan Anda"
              subheading="Klik kartu status untuk melihat daftar tiket terkait, atau tinjau grafik dan peta lokasi."
              actionSlot={
                <Button size="sm" variant="secondary" onClick={() => handleNavChange('all')}>
                  <span>Lihat Semua Tiket</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                </Button>
              }
              onSelectStatusGroup={handleDrillDown}
              onSelectMapReport={(report) =>
                navigate(`/tiket/${report.ticketCode}`, { state: buildTicketLinkState(location) })
              }
              onSelectMapTicketCode={(ticketCode) =>
                navigate(`/tiket/${ticketCode}`, { state: buildTicketLinkState(location) })
              }
            />

            {/* Recent Reports Quick-Action Card */}
            {recentReports.length > 0 && (
              <section className="admin-card overflow-hidden rounded-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FAFBFD] px-5 py-3.5">
                  <div>
                    <h3 className="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#112B44]">
                      Aktivitas &amp; Laporan Terbaru
                    </h3>
                    <p className="mt-0.5 mb-0 text-[13px] text-[#64748B]">
                      4 pembaruan laporan terakhir pada akun Anda.
                    </p>
                  </div>
                  <Button size="xs" variant="secondary" onClick={() => handleNavChange('all')}>
                    <span>Buka Daftar Lengkap</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>

                <div className="divide-y divide-[#EEF2F6]">
                  {recentReports.map((report, idx) => (
                    <div
                      key={report.id}
                      className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9] font-mono text-[11.5px] font-semibold text-[#64748B] tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[12px] font-bold text-[#112B44] tabular-nums">
                              {report.ticketCode}
                            </span>
                            <StatusIndicator status={report.status} compact variant="badge" />
                          </div>
                          <p className="m-0 truncate text-[14px] font-semibold text-[#112B44]">
                            {report.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#64748B]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-[#94A3B8]" strokeWidth={1.85} aria-hidden="true" />
                              Kec. {districtName(report.districtId)}
                            </span>
                            <span>Diperbarui {formatWib(report.updatedAt).split(',')[0]}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 pl-9 sm:pl-0">
                        {report.status === 'PENDING_CITIZEN_SIGN_OFF' &&
                          (report.isOwnReport ?? report.reporterId === user?.id) && (
                            <TableActionButton
                              intent="emerald"
                              icon={
                                <CheckCircle2
                                  className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                                  strokeWidth={2.2}
                                  aria-hidden="true"
                                />
                              }
                              onClick={() =>
                                navigate(`/tiket/${report.ticketCode}`, {
                                  state: buildTicketLinkState(location),
                                })
                              }
                            >
                              Konfirmasi
                            </TableActionButton>
                          )}
                        <TableDetailLink to={`/tiket/${report.ticketCode}`} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <ReportsTable
            key={`${tab}-${tableKey}`}
            reports={activeList}
            categories={categories}
            districts={districts}
            villages={villages}
            units={units}
            defaultStatusGroup={drillFilter}
            defaultPageSize={10}
            showUnitColumn
            serverMode={serverMode}
            emptyMessage={
              tab === 'own'
                ? 'Anda belum membuat laporan. Klik "Buat Laporan" untuk mulai melapor.'
                : 'Belum ada laporan yang Anda pantau.'
            }
            renderRowAction={(report) => (
              <>
                {report.status === 'PENDING_CITIZEN_SIGN_OFF' &&
                  (report.isOwnReport ?? report.reporterId === user?.id) && (
                    <TableActionButton
                      intent="emerald"
                      icon={
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      }
                      onClick={() =>
                        navigate(`/tiket/${report.ticketCode}`, {
                          state: buildTicketLinkState(location),
                        })
                      }
                    >
                      Konfirmasi
                    </TableActionButton>
                  )}
                {tab === 'watched' && (
                  <TableActionButton
                    intent="subtle"
                    icon={<EyeOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />}
                    onClick={() => unwatchMut.mutate(report.id)}
                  >
                    Berhenti
                  </TableActionButton>
                )}
              </>
            )}
          />
        )}
      </div>
    </WorkspaceShell>
  );
}
