import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Paperclip,
  Scale,
  SlidersHorizontal,
  Wrench,
  XCircle,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import {
  ReportsTable,
  type ReportsTableServerMode,
  type ReportsTableSortOption,
} from '@/components/tickets/ReportsTable';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { TableActionButton } from '@/components/tickets/TableActionButtons';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { TabsBar } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { REJECTION_REASONS, buildStatusGroupCounts, type StatusGroupKey } from '@/config/statuses';
import { useAuth } from '@/context/AuthContext';
import { validateDocumentFile } from '@/lib/fileUpload';
import { useTabSearchParam } from '@/lib/navigation';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import {
  PastaraApiError,
  type Report,
  type TicketStatus,
  type UnitInboxTab,
} from '@/types/pastara';

const ADMIN_NAV_TABS = [
  'dashboard',
  'all',
  'verify',
  'progress',
  'apbd',
  'signoff',
  'disputed',
  'closed',
  'rejected',
] as const;

type AdminNavTab = (typeof ADMIN_NAV_TABS)[number];

type DispositionAction = 'track1' | 'apbd' | 'reroute' | 'reject';

const TAB_STATUS_MAP: Partial<Record<AdminNavTab, TicketStatus[]>> = {
  verify: ['ROUTED_TO_UNIT'],
  progress: ['IN_PROGRESS', 'REOPENED_BY_AUDIT'],
  apbd: ['BUDGET_SCHEDULED'],
  signoff: ['PENDING_CITIZEN_SIGN_OFF'],
  disputed: ['DISPUTED'],
  closed: ['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'],
  rejected: ['REJECTED'],
};

const NAV_TO_UNIT_API_TAB: Partial<Record<AdminNavTab, UnitInboxTab>> = {
  verify: 'verification',
  progress: 'in_progress',
  apbd: 'apbd',
  signoff: 'sign_off',
  disputed: 'disputed',
  closed: 'closed',
  rejected: 'rejected',
};

function getJakartaDateInfo() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? 2026);
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? 12);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? 9);
  const currentQuarter = `${year}-Q${Math.floor((month - 1) / 3) + 1}`;
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));
  const tomorrowWib = tomorrow.toISOString().slice(0, 10);
  return { year, currentQuarter, tomorrowWib };
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof PastaraApiError) {
    const firstField = err.fields ? Object.values(err.fields)[0] : undefined;
    return firstField || err.message;
  }
  return fallback;
}

/**
 * Admin Unit Verification & Dual-Track Disposition Workspace (M04: FR-016..FR-024).
 * Strictly enforces Escrow Guard (BR-001): ZERO "Selesai/Tutup" button anywhere.
 */
export default function AdminUnitPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const jakartaDate = useMemo(() => getJakartaDateInfo(), []);
  const liveMode = isLiveApiMode();

  const [navTab, setNavTab] = useTabSearchParam(ADMIN_NAV_TABS, 'dashboard');
  const [managedReportId, setManagedReportId] = useState<string | null>(null);
  const [actionTab, setActionTab] = useState<DispositionAction>('track1');

  const [serverSearch, setServerSearch] = useState('');
  const [serverStatusGroup, setServerStatusGroup] = useState<StatusGroupKey>('ALL');
  const [serverSort, setServerSort] = useState<ReportsTableSortOption>('newest');
  const [serverPage, setServerPage] = useState(1);
  const [serverPageSize, setServerPageSize] = useState(10);

  const [officerId, setOfficerId] = useState('');
  const [assignNote, setAssignNote] = useState('');

  const [fiscalYear, setFiscalYear] = useState(jakartaDate.year + 1);
  const [rkaRef, setRkaRef] = useState('');
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q2');
  const [estBudget, setEstBudget] = useState('');
  const [apbdNotes, setApbdNotes] = useState('');
  const [apbdProofFile, setApbdProofFile] = useState<File | null>(null);

  const [milestoneQuarter, setMilestoneQuarter] = useState(jakartaDate.currentQuarter);
  const [milestoneNote, setMilestoneNote] = useState('');
  const [milestoneProofFile, setMilestoneProofFile] = useState<File | null>(null);
  const [milestoneAttachFile, setMilestoneAttachFile] = useState<File | null>(null);
  const [execDate, setExecDate] = useState('');
  const [execOfficerId, setExecOfficerId] = useState('');

  const [rerouteUnitId, setRerouteUnitId] = useState('');
  const [rerouteCategoryId, setRerouteCategoryId] = useState('');
  const [rerouteReason, setRerouteReason] = useState('');
  const [rejectCode, setRejectCode] = useState<string>(REJECTION_REASONS[0].code);
  const [rejectNote, setRejectNote] = useState('');
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);

  const [newOfficerId, setNewOfficerId] = useState('');
  const [changeReason, setChangeReason] = useState('');

  const isServerTableTab = liveMode && navTab !== 'dashboard';
  const effectiveUnitApiTab: UnitInboxTab | undefined = useMemo(() => {
    if (navTab !== 'all') return NAV_TO_UNIT_API_TAB[navTab];
    switch (serverStatusGroup) {
      case 'NOT_STARTED':
        return 'verification';
      case 'IN_PROGRESS':
        return 'in_progress';
      case 'BUDGET':
        return 'apbd';
      case 'WAITING_CONFIRM':
        return 'sign_off';
      case 'DISPUTED':
        return 'disputed';
      case 'DONE':
        return 'closed';
      case 'REJECTED':
        return 'rejected';
      default:
        return undefined;
    }
  }, [navTab, serverStatusGroup]);

  const wsQuery = useQuery({
    queryKey: ['admin-workspace'],
    queryFn: () => pastaraService.getAdminUnitWorkspace(),
  });

  const overviewQuery = useQuery({
    queryKey: ['dashboard-overview', user?.id],
    queryFn: () => pastaraService.getDashboardOverview(10),
    enabled: Boolean(user),
  });

  const unitTabQuery = useQuery({
    queryKey: [
      'unit-reports',
      {
        tab: effectiveUnitApiTab ?? 'all',
        q: serverSearch,
        sort: serverSort,
        page: serverPage,
        perPage: serverPageSize,
      },
    ],
    queryFn: () =>
      pastaraService.listUnitReports({
        tab: effectiveUnitApiTab,
        q: serverSearch || undefined,
        sort: serverSort === 'oldest' ? 'oldest' : 'newest',
        page: serverPage,
        perPage: serverPageSize,
      }),
    enabled: isServerTableTab,
    placeholderData: (prev, prevQuery) => {
      const prevParams = prevQuery?.queryKey[1] as { tab?: string } | undefined;
      return prevParams?.tab === (effectiveUnitApiTab ?? 'all') ? prev : undefined;
    },
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const allReports = useMemo(() => wsQuery.data?.reports ?? [], [wsQuery.data?.reports]);
  const officers = useMemo(() => wsQuery.data?.officers ?? [], [wsQuery.data?.officers]);
  const unit = wsQuery.data?.unit;
  const serverTime =
    unitTabQuery.data?.serverTime ?? wsQuery.data?.serverTime ?? new Date().toISOString();
  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];
  const otherUnits = (masterQuery.data?.units ?? []).filter((u) => u.isActive && u.id !== unit?.id);

  const activeReport: Report | null = useMemo(() => {
    if (!managedReportId) return null;
    return (
      unitTabQuery.data?.reports.find((r) => r.id === managedReportId) ??
      allReports.find((r) => r.id === managedReportId) ??
      null
    );
  }, [unitTabQuery.data?.reports, allReports, managedReportId]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-workspace'] });
    void queryClient.invalidateQueries({ queryKey: ['unit-reports'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
    void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
    void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const track1Mut = useMutation({
    mutationFn: () =>
      pastaraService.adminAssignTrack1({
        reportId: activeReport!.id,
        officerId: officerId || officers[0]?.id || '',
        note: assignNote,
      }),
    onSuccess: (r) => {
      notify(`Laporan ${r.ticketCode} berhasil ditugaskan ke petugas lapangan.`, 'success');
      setAssignNote('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal menugaskan.'), 'error'),
  });

  const apbdMut = useMutation({
    mutationFn: () =>
      pastaraService.adminScheduleApbd({
        reportId: activeReport!.id,
        fiscalYear,
        proposalRefNumber: rkaRef,
        targetQuarter: quarter,
        estimatedBudget: estBudget ? Number(estBudget) : null,
        documentProofName: apbdProofFile?.name ?? null,
        documentProofFile: apbdProofFile,
        notes: apbdNotes,
      }),
    onSuccess: (r) => {
      notify(`Laporan ${r.ticketCode} dijadwalkan masuk anggaran ${fiscalYear} (${quarter}).`, 'success');
      setRkaRef('');
      setEstBudget('');
      setApbdNotes('');
      setApbdProofFile(null);
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal menjadwalkan anggaran.'), 'error'),
  });

  const milestoneMut = useMutation({
    mutationFn: () =>
      pastaraService.adminUpdateMilestone({
        reportId: activeReport!.id,
        quarterLabel: milestoneQuarter,
        note: milestoneNote,
        documentName: milestoneAttachFile?.name ?? milestoneProofFile?.name ?? null,
        documentProofFile: milestoneProofFile,
        attachmentFile: milestoneAttachFile,
      }),
    onSuccess: () => {
      notify('Pembaruan progres anggaran tersimpan.', 'success');
      setMilestoneNote('');
      setMilestoneProofFile(null);
      setMilestoneAttachFile(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal memperbarui progres.'), 'error'),
  });

  const execMut = useMutation({
    mutationFn: () =>
      pastaraService.adminStartApbdExecution({
        reportId: activeReport!.id,
        targetDate: execDate,
        officerId: execOfficerId || officers[0]?.id || '',
      }),
    onSuccess: (r) => {
      notify(`Pengerjaan lapangan proyek anggaran ${r.ticketCode} dimulai.`, 'success');
      setExecDate('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal memulai pengerjaan.'), 'error'),
  });

  const rerouteMut = useMutation({
    mutationFn: () =>
      pastaraService.adminReroute({
        reportId: activeReport!.id,
        targetUnitId: rerouteUnitId,
        newCategoryId: rerouteCategoryId || undefined,
        reason: rerouteReason,
      }),
    onSuccess: (r) => {
      notify(`Laporan ${r.ticketCode} dialihkan ke dinas yang berwenang.`, 'success');
      setRerouteReason('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal mengalihkan dinas.'), 'error'),
  });

  const rejectMut = useMutation({
    mutationFn: () =>
      pastaraService.adminReject({
        reportId: activeReport!.id,
        reasonCode: rejectCode,
        explanation: rejectNote,
      }),
    onSuccess: (r) => {
      setConfirmRejectOpen(false);
      notify(`Laporan ${r.ticketCode} ditandai Ditolak.`, 'info');
      setRejectNote('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal menolak laporan.'), 'error'),
  });

  const changeOfficerMut = useMutation({
    mutationFn: () =>
      pastaraService.adminChangeOfficer({
        reportId: activeReport!.id,
        newOfficerId,
        reason: changeReason,
      }),
    onSuccess: () => {
      notify('Petugas lapangan berhasil diganti.', 'success');
      setChangeReason('');
      setNewOfficerId('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal mengganti petugas.'), 'error'),
  });

  const countByTab = (t: AdminNavTab) => {
    const overview = overviewQuery.data;
    if (overview) {
      if (t === 'all' || t === 'dashboard') return overview.totalReports;
      const statuses = TAB_STATUS_MAP[t] ?? [];
      return statuses.reduce((sum, st) => sum + (overview.countsByStatus[st] ?? 0), 0);
    }
    const statuses = TAB_STATUS_MAP[t];
    if (!statuses) return allReports.length;
    return allReports.filter((r) => statuses.includes(r.status)).length;
  };

  const tabReports = useMemo(() => {
    if (isServerTableTab) {
      return unitTabQuery.data?.reports ?? [];
    }
    if (navTab === 'all' || navTab === 'dashboard') return allReports;
    const statuses = TAB_STATUS_MAP[navTab] ?? [];
    return allReports.filter((r) => statuses.includes(r.status));
  }, [isServerTableTab, unitTabQuery.data?.reports, allReports, navTab]);

  const handleNavChange = (nextTab: AdminNavTab) => {
    setNavTab(nextTab);
    setServerSearch('');
    setServerStatusGroup('ALL');
    setServerSort('newest');
    setServerPage(1);
  };

  const serverStatusCounts = useMemo(
    () => buildStatusGroupCounts(overviewQuery.data?.countsByStatus, overviewQuery.data?.totalReports),
    [overviewQuery.data?.countsByStatus, overviewQuery.data?.totalReports],
  );

  const serverMode: ReportsTableServerMode | undefined = isServerTableTab
    ? {
        meta: unitTabQuery.data?.meta ?? {
          currentPage: serverPage,
          lastPage: 1,
          perPage: serverPageSize,
          total: tabReports.length,
        },
        search: serverSearch,
        statusGroup: serverStatusGroup,
        sortBy: serverSort,
        pageSize: serverPageSize,
        isLoading: unitTabQuery.isFetching,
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

  const quarterOptions = useMemo(() => {
    const years = [jakartaDate.year, jakartaDate.year + 1, jakartaDate.year + 2];
    const items: string[] = [];
    for (const y of years) {
      for (const q of ['Q1', 'Q2', 'Q3', 'Q4'] as const) {
        items.push(`${y}-${q}`);
      }
    }
    return items;
  }, [jakartaDate.year]);

  const handlePickDocument = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (file: File | null) => void,
  ) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const { file, error } = validateDocumentFile(picked);
    if (error) {
      notify(error, 'error');
      e.target.value = '';
      return;
    }
    setter(file ?? null);
    e.target.value = '';
  };

  const canManageStatus = (status: TicketStatus) =>
    status === 'ROUTED_TO_UNIT' ||
    status === 'IN_PROGRESS' ||
    status === 'REOPENED_BY_AUDIT' ||
    status === 'BUDGET_SCHEDULED';

  const openManage = (r: Report) => {
    setManagedReportId(r.id);
    setActionTab('track1');
    setNewOfficerId('');
    setChangeReason('');
  };

  const closeManage = () => {
    setManagedReportId(null);
    setNewOfficerId('');
    setChangeReason('');
  };

  return (
    <WorkspaceShell
      roleBadge="ADMIN UNIT DINAS"
      unitLabel={unit?.name ?? 'Unit Kerja'}
      workspaceTitle={`Kotak Masuk ${unit?.name ?? 'Unit Kerja'}`}
      workspaceSubtitle="Kelola laporan yang masuk ke dinas Anda, tugaskan petugas lapangan, atau jadwalkan proyek ke anggaran tahun depan."
      escrowNotice="Admin Unit tidak dapat menutup laporan secara sepihak. Laporan hanya selesai setelah dikonfirmasi warga atau diputus Inspektorat."
      activeNav={navTab}
      onSelectNav={handleNavChange}
      navItems={[
        {
          id: 'dashboard',
          group: 'Ringkasan',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'all',
          group: 'Daftar Laporan',
          label: 'Semua Tiket',
          count: countByTab('all'),
          icon: <ListChecks className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'verify',
          group: 'Antrean Kerja',
          label: 'Belum Dikerjakan',
          count: countByTab('verify'),
          icon: <Inbox className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'progress',
          group: 'Antrean Kerja',
          label: 'Sedang Dikerjakan',
          count: countByTab('progress'),
          icon: <Wrench className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'apbd',
          group: 'Antrean Kerja',
          label: 'Masuk Anggaran',
          count: countByTab('apbd'),
          icon: <CalendarClock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'signoff',
          group: 'Pantauan',
          label: 'Konfirmasi Warga',
          count: countByTab('signoff'),
          icon: <Clock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'disputed',
          group: 'Pantauan',
          label: 'Perlu Diperiksa',
          count: countByTab('disputed'),
          alert: true,
          icon: <Scale className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'closed',
          group: 'Arsip',
          label: 'Sudah Selesai',
          count: countByTab('closed'),
          icon: <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'rejected',
          group: 'Arsip',
          label: 'Ditolak',
          count: countByTab('rejected'),
          icon: <XCircle className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      {wsQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : navTab === 'dashboard' ? (
        <RoleDashboardOverview
          reports={allReports}
          categories={categories}
          overview={overviewQuery.data}
          heading={`Dashboard ${unit?.name ?? 'Unit Kerja'}`}
          subheading="Grafik jumlah laporan per kategori dan peta warna status di wilayah penanganan unit Anda."
          actionSlot={
            <Button variant="primary" onClick={() => handleNavChange('verify')}>
              Tinjau Laporan Masuk ({countByTab('verify')})
            </Button>
          }
          onSelectMapReport={(r) => {
            if (canManageStatus(r.status)) openManage(r);
          }}
        />
      ) : (
        <ReportsTable
          key={navTab}
          reports={tabReports}
          categories={categories}
          districts={districts}
          villages={villages}
          showStatusFilter={navTab === 'all'}
          serverMode={serverMode}
          selectedReportId={managedReportId}
          emptyMessage="Tidak ada laporan pada kategori ini."
          renderRowAction={(report) =>
            canManageStatus(report.status) ? (
              <TableActionButton
                intent="navy"
                icon={
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 shrink-0 text-[#93C5FD] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                }
                onClick={() => openManage(report)}
              >
                Kelola
              </TableActionButton>
            ) : null
          }
        />
      )}

      {/* Disposition modal: no direct Close/Selesai button per BR-001 */}
      <ModalDialog
        open={Boolean(activeReport)}
        onClose={closeManage}
        title={activeReport ? `Kelola Laporan ${activeReport.ticketCode}` : 'Kelola Laporan'}
        className="max-w-3xl"
      >
        {activeReport && (
          <div className="space-y-5 text-[15px]">
            <div className="rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusIndicator status={activeReport.status} />
                <SlaCountdown report={activeReport} serverTime={serverTime} compact />
              </div>
              <h3 className="text-[17px] font-bold text-[#112B44]">{activeReport.title}</h3>
              <p className="text-[14px] text-[#425466]">{activeReport.descriptionSanitized}</p>
            </div>

            {activeReport.status === 'ROUTED_TO_UNIT' && (
              <div className="space-y-4">
                <TabsBar
                  ariaLabel="Pilihan tindakan laporan"
                  value={actionTab}
                  onChange={setActionTab}
                  items={[
                    { id: 'track1', label: 'Tugaskan Petugas' },
                    { id: 'apbd', label: 'Masuk Anggaran' },
                    { id: 'reroute', label: 'Alihkan Dinas' },
                    { id: 'reject', label: 'Tolak Laporan' },
                  ]}
                />

                {actionTab === 'track1' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="adm-officer" className="mb-1.5 block font-semibold text-[#112B44]">
                        Pilih Petugas Lapangan
                      </label>
                      <Select
                        id="adm-officer"
                        value={officerId || officers[0]?.id || ''}
                        onChange={(e) => setOfficerId(e.target.value)}
                      >
                        {officers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                            {o.activeTasksCount !== undefined ? ` (${o.activeTasksCount} tugas aktif)` : ''}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="adm-note" className="mb-1.5 block font-semibold text-[#112B44]">
                        Instruksi Kerja (opsional)
                      </label>
                      <Textarea
                        id="adm-note"
                        rows={2}
                        value={assignNote}
                        onChange={(e) => setAssignNote(e.target.value)}
                        placeholder="Contoh: Prioritaskan perbaikan hari ini..."
                      />
                    </div>
                    <Button
                      variant="emerald"
                      isLoading={track1Mut.isPending}
                      onClick={() => track1Mut.mutate()}
                    >
                      Tugaskan Petugas Sekarang
                    </Button>
                  </div>
                )}

                {actionTab === 'apbd' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="apbd-year" className="mb-1.5 block font-semibold text-[#112B44]">
                          Tahun Anggaran
                        </label>
                        <Select
                          id="apbd-year"
                          value={fiscalYear}
                          onChange={(e) => setFiscalYear(Number(e.target.value))}
                        >
                          {[jakartaDate.year, jakartaDate.year + 1, jakartaDate.year + 2].map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <label htmlFor="apbd-q" className="mb-1.5 block font-semibold text-[#112B44]">
                          Target Pelaksanaan
                        </label>
                        <Select
                          id="apbd-q"
                          value={quarter}
                          onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
                        >
                          <option value="Q1">Triwulan 1 (Jan–Mar)</option>
                          <option value="Q2">Triwulan 2 (Apr–Jun)</option>
                          <option value="Q3">Triwulan 3 (Jul–Sep)</option>
                          <option value="Q4">Triwulan 4 (Okt–Des)</option>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="apbd-ref" className="mb-1.5 block font-semibold text-[#112B44]">
                          Nomor Dokumen Usulan
                        </label>
                        <Input
                          id="apbd-ref"
                          value={rkaRef}
                          onChange={(e) => setRkaRef(e.target.value)}
                          placeholder="RKA/DPUPR/2027/041"
                        />
                      </div>
                      <div>
                        <label htmlFor="apbd-est" className="mb-1.5 block font-semibold text-[#112B44]">
                          Perkiraan Biaya (Rp, opsional)
                        </label>
                        <Input
                          id="apbd-est"
                          type="number"
                          value={estBudget}
                          onChange={(e) => setEstBudget(e.target.value)}
                          placeholder="350000000"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="apbd-notes" className="mb-1.5 block font-semibold text-[#112B44]">
                        Penjelasan untuk Warga (minimal 20 karakter)
                      </label>
                      <Textarea
                        id="apbd-notes"
                        rows={3}
                        value={apbdNotes}
                        onChange={(e) => setApbdNotes(e.target.value)}
                        placeholder="Jelaskan alasan perbaikan harus melalui anggaran tahun depan..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="apbd-doc" className="block font-semibold text-[#112B44]">
                        Dokumen Bukti Usulan RKA/DPA (PDF / JPG / PNG, maks. 5 MB — opsional saat awal)
                      </label>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label
                          htmlFor="apbd-doc"
                          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3.5 text-sm font-semibold text-[#112B44] hover:bg-[#F4F7FA]"
                        >
                          <Paperclip className="h-4 w-4 text-[#475569]" strokeWidth={1.85} />
                          <span>{apbdProofFile ? 'Ganti Berkas' : 'Pilih Berkas PDF / Gambar'}</span>
                          <input
                            id="apbd-doc"
                            type="file"
                            accept="application/pdf,image/jpeg,image/png"
                            onChange={(e) => handlePickDocument(e, setApbdProofFile)}
                            className="sr-only"
                          />
                        </label>
                        {apbdProofFile && (
                          <span className="inline-flex items-center gap-2 rounded-md bg-[#ECFDF5] px-2.5 py-1 font-mono text-xs font-semibold text-[#065F46]">
                            <span>{apbdProofFile.name}</span>
                            <button
                              type="button"
                              onClick={() => setApbdProofFile(null)}
                              className="border-0 bg-transparent text-[#991B1B] underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      disabled={rkaRef.trim().length < 3 || apbdNotes.trim().length < 20}
                      isLoading={apbdMut.isPending}
                      onClick={() => apbdMut.mutate()}
                    >
                      Simpan ke Jadwal Anggaran
                    </Button>
                  </div>
                )}

                {actionTab === 'reroute' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="rr-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                        Dinas Tujuan Baru
                      </label>
                      <Select
                        id="rr-unit"
                        value={rerouteUnitId}
                        onChange={(e) => setRerouteUnitId(e.target.value)}
                      >
                        <option value="">-- Pilih dinas berwenang --</option>
                        {otherUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="rr-cat" className="mb-1.5 block font-semibold text-[#112B44]">
                        Ubah Kategori (opsional)
                      </label>
                      <Select
                        id="rr-cat"
                        value={rerouteCategoryId}
                        onChange={(e) => setRerouteCategoryId(e.target.value)}
                      >
                        <option value="">Tetap seperti sebelumnya</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="rr-reason" className="mb-1.5 block font-semibold text-[#112B44]">
                        Alasan Pengalihan (minimal 20 karakter)
                      </label>
                      <Textarea
                        id="rr-reason"
                        rows={2}
                        value={rerouteReason}
                        onChange={(e) => setRerouteReason(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="primary"
                      disabled={!rerouteUnitId || rerouteReason.trim().length < 20}
                      isLoading={rerouteMut.isPending}
                      onClick={() => rerouteMut.mutate()}
                    >
                      Alihkan Laporan
                    </Button>
                  </div>
                )}

                {actionTab === 'reject' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="rj-code" className="mb-1.5 block font-semibold text-[#112B44]">
                        Alasan Penolakan
                      </label>
                      <Select
                        id="rj-code"
                        value={rejectCode}
                        onChange={(e) => setRejectCode(e.target.value)}
                      >
                        {REJECTION_REASONS.map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="rj-note" className="mb-1.5 block font-semibold text-[#112B44]">
                        Penjelasan untuk Warga (minimal 20 karakter)
                      </label>
                      <Textarea
                        id="rj-note"
                        rows={3}
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="danger"
                      disabled={rejectNote.trim().length < 20}
                      onClick={() => setConfirmRejectOpen(true)}
                    >
                      Tolak Laporan
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(activeReport.status === 'IN_PROGRESS' ||
              activeReport.status === 'REOPENED_BY_AUDIT') && (
              <div className="space-y-4">
                <h4 className="font-bold text-[#112B44]">Ganti Petugas Lapangan</h4>
                <Select
                  value={newOfficerId}
                  onChange={(e) => setNewOfficerId(e.target.value)}
                  aria-label="Pilih petugas pengganti"
                >
                  <option value="">-- Pilih petugas pengganti --</option>
                  {officers
                    .filter((o) => o.id !== activeReport.assignedOfficerId)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                </Select>
                <Input
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="Alasan penggantian petugas (minimal 10 karakter)"
                />
                <Button
                  variant="primary"
                  disabled={!newOfficerId || changeReason.trim().length < 10}
                  isLoading={changeOfficerMut.isPending}
                  onClick={() => changeOfficerMut.mutate()}
                >
                  Simpan Penggantian Petugas
                </Button>
              </div>
            )}

            {activeReport.status === 'BUDGET_SCHEDULED' && (
              <div className="space-y-5">
                <div className="space-y-3 border-b border-[#E8EDF3] pb-5">
                  <h4 className="font-bold text-[#112B44]">Tambah Catatan Progres Anggaran</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ms-quarter" className="mb-1 block text-sm font-semibold text-[#112B44]">
                        Periode Triwulan (YYYY-Q1..Q4)
                      </label>
                      <Select
                        id="ms-quarter"
                        value={milestoneQuarter}
                        onChange={(e) => setMilestoneQuarter(e.target.value)}
                      >
                        {quarterOptions.map((qLabel) => (
                          <option key={qLabel} value={qLabel}>
                            {qLabel}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <Textarea
                    rows={2}
                    value={milestoneNote}
                    onChange={(e) => setMilestoneNote(e.target.value)}
                    placeholder="Contoh: Usulan sudah disetujui dalam rapat pembahasan anggaran (minimal 20 karakter)..."
                  />
                  <div className="flex flex-wrap gap-3">
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3 text-xs font-semibold text-[#112B44] hover:bg-[#F4F7FA]">
                      <Paperclip className="h-3.5 w-3.5 text-[#475569]" />
                      <span>
                        {milestoneProofFile
                          ? `Bukti Usulan: ${milestoneProofFile.name}`
                          : 'Unggah Bukti Usulan RKA/DPA (opsional)'}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        onChange={(e) => handlePickDocument(e, setMilestoneProofFile)}
                        className="sr-only"
                      />
                    </label>
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3 text-xs font-semibold text-[#112B44] hover:bg-[#F4F7FA]">
                      <Paperclip className="h-3.5 w-3.5 text-[#475569]" />
                      <span>
                        {milestoneAttachFile
                          ? `Lampiran Progres: ${milestoneAttachFile.name}`
                          : 'Unggah Lampiran Progres (opsional)'}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        onChange={(e) => handlePickDocument(e, setMilestoneAttachFile)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <Button
                    variant="outline"
                    disabled={milestoneNote.trim().length < 20}
                    isLoading={milestoneMut.isPending}
                    onClick={() => milestoneMut.mutate()}
                  >
                    Simpan Pembaruan
                  </Button>
                </div>

                <div className="space-y-3">
                  <h4 className="font-bold text-[#112B44]">Mulai Pengerjaan di Lapangan</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      type="date"
                      min={jakartaDate.tomorrowWib}
                      value={execDate}
                      onChange={(e) => setExecDate(e.target.value)}
                      aria-label="Target tanggal selesai"
                    />
                    <Select
                      value={execOfficerId || officers[0]?.id || ''}
                      onChange={(e) => setExecOfficerId(e.target.value)}
                      aria-label="Petugas penanggung jawab"
                    >
                      {officers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                          {o.activeTasksCount !== undefined ? ` (${o.activeTasksCount} tugas aktif)` : ''}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    variant="emerald"
                    disabled={!execDate}
                    isLoading={execMut.isPending}
                    onClick={() => execMut.mutate()}
                  >
                    Mulai Pengerjaan Proyek
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={confirmRejectOpen}
        onClose={() => setConfirmRejectOpen(false)}
        title="Konfirmasi Penolakan Laporan"
      >
        <div className="space-y-4 text-[15px]">
          <p className="text-[#425466]">
            Apakah Anda yakin menolak laporan ini? Alasan penolakan akan ditampilkan kepada pelapor.
          </p>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setConfirmRejectOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              isLoading={rejectMut.isPending}
              onClick={() => rejectMut.mutate()}
            >
              Ya, Tolak Laporan
            </Button>
          </div>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
