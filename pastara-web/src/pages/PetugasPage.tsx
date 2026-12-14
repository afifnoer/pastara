import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  ExternalLink,
  LayoutDashboard,
  ListChecks,
  Navigation,
  Trash2,
  Wrench,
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
import { Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { useToast } from '@/components/ui/Toast';
import { buildStatusGroupCounts, type StatusGroupKey } from '@/config/statuses';
import { useAuth } from '@/context/AuthContext';
import { validatePhotoFiles } from '@/lib/fileUpload';
import { useTabSearchParam } from '@/lib/navigation';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type PhotoUploadItem, type Report } from '@/types/pastara';

const PETUGAS_TABS = ['dashboard', 'active', 'reopened', 'all'] as const;

type PetugasTab = (typeof PETUGAS_TABS)[number];

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof PastaraApiError) {
    const firstField = err.fields ? Object.values(err.fields)[0] : undefined;
    return firstField || err.message;
  }
  return fallback;
}

export default function PetugasPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const liveMode = isLiveApiMode();

  const [tab, setTab] = useTabSearchParam(PETUGAS_TABS, 'dashboard');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskSnapshot, setTaskSnapshot] = useState<Report | null>(null);
  const [modalTab, setModalTab] = useState<'progress' | 'evidence'>('progress');
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSuccess, setModalSuccess] = useState<string | null>(null);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState('');
  const [progressPhotos, setProgressPhotos] = useState<PhotoUploadItem[]>([]);
  const [afterNote, setAfterNote] = useState('');
  const [afterPhotos, setAfterPhotos] = useState<PhotoUploadItem[]>([]);
  const [simulateFarGps, setSimulateFarGps] = useState(false);
  const [deviceCoords, setDeviceCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const [serverSearch, setServerSearch] = useState('');
  const [serverStatusGroup, setServerStatusGroup] = useState<StatusGroupKey>('ALL');
  const [serverSort, setServerSort] = useState<ReportsTableSortOption>('newest');
  const [serverPage, setServerPage] = useState(1);
  const [serverPageSize, setServerPageSize] = useState(10);

  const isServerTab = liveMode && (tab === 'active' || tab === 'reopened');

  const tasksQuery = useQuery({
    queryKey: ['petugas-tasks'],
    queryFn: () => pastaraService.getPetugasTasks(),
  });

  const overviewQuery = useQuery({
    queryKey: ['dashboard-overview', user?.id],
    queryFn: () => pastaraService.getDashboardOverview(10),
    enabled: Boolean(user),
  });

  const officerTabQuery = useQuery({
    queryKey: [
      'officer-tasks',
      tab === 'reopened' ? 'reopened' : 'active',
      { q: serverSearch, page: serverPage, perPage: serverPageSize },
    ],
    queryFn: () =>
      pastaraService.listOfficerTasks({
        status: tab === 'reopened' ? 'reopened' : 'active',
        q: serverSearch || undefined,
        page: serverPage,
        perPage: serverPageSize,
      }),
    enabled: isServerTab,
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === (tab === 'reopened' ? 'reopened' : 'active') ? prev : undefined,
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const closeTaskModal = () => {
    setSelectedTaskId(null);
    setTaskSnapshot(null);
    setModalError(null);
    setModalSuccess(null);
    setGpsStatusMsg(null);
  };

  const progressMut = useMutation({
    mutationFn: (reportId: string) =>
      pastaraService.petugasAddProgress({
        reportId,
        note: progressNote,
        photoDataUrls: progressPhotos.map((p) => p.previewUrl),
        photoFiles: progressPhotos.map((p) => p.file).filter((f): f is File => Boolean(f)),
      }),
    onSuccess: (updatedReport) => {
      const uploadedCount = progressPhotos.length;
      setTaskSnapshot(updatedReport);
      setProgressNote('');
      setProgressPhotos([]);
      setModalError(null);
      setModalSuccess(
        uploadedCount > 0
          ? `Catatan progres dan ${uploadedCount} foto berhasil disimpan. Foto tersimpan tampil pada daftar di bawah.`
          : 'Catatan progres lapangan berhasil disimpan.',
      );
      notify('Catatan perkembangan lapangan berhasil disimpan.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['petugas-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-tasks'] });
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err, 'Gagal menyimpan catatan progres.');
      setModalSuccess(null);
      setModalError(msg);
      notify(msg, 'error');
    },
  });

  const uploadMut = useMutation({
    mutationFn: (report: Report) =>
      pastaraService.petugasUploadAfterEvidence({
        reportId: report.id,
        actionNote: afterNote,
        photoDataUrls: afterPhotos.map((p) => p.previewUrl),
        photoFiles: afterPhotos.map((p) => p.file).filter((f): f is File => Boolean(f)),
        capturedLat: liveMode
          ? (deviceCoords?.lat ?? null)
          : report.latitude + (simulateFarGps ? 0.0058 : 0.0002),
        capturedLng: liveMode
          ? (deviceCoords?.lng ?? null)
          : report.longitude + (simulateFarGps ? 0.001 : 0.0001),
      }),
    onSuccess: (res) => {
      setAfterNote('');
      setAfterPhotos([]);
      setDeviceCoords(null);
      closeTaskModal();
      if (res.geotagWarning) {
        notify(
          `Foto perbaikan terkirim dengan catatan jarak lokasi (${res.distanceMeters ?? 'tidak tercatat'} m) untuk diperiksa warga.`,
          'info',
        );
      } else {
        notify(
          'Foto bukti perbaikan terkirim! Laporan sekarang menunggu konfirmasi warga.',
          'success',
        );
      }
      void queryClient.invalidateQueries({ queryKey: ['petugas-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err, 'Gagal mengirim bukti foto perbaikan.');
      setModalError(msg);
      notify(msg, 'error');
    },
  });

  const activeTasks = useMemo(() => tasksQuery.data?.reports ?? [], [tasksQuery.data?.reports]);
  const allAssigned = useMemo(
    () => tasksQuery.data?.allAssignedReports ?? activeTasks,
    [tasksQuery.data?.allAssignedReports, activeTasks],
  );
  const reopenedTasks = useMemo(
    () => activeTasks.filter((t) => t.status === 'REOPENED_BY_AUDIT'),
    [activeTasks],
  );
  const serverTime =
    officerTabQuery.data?.serverTime ?? tasksQuery.data?.serverTime ?? new Date().toISOString();

  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];

  const handleProgressFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setModalError(null);
    setModalSuccess(null);
    const { items, error } = await validatePhotoFiles(e.target.files, progressPhotos.length);
    if (error) {
      setModalError(error);
      notify(error, 'error');
      e.target.value = '';
      return;
    }
    setProgressPhotos((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  const handleAfterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setModalError(null);
    const { items, error } = await validatePhotoFiles(e.target.files, afterPhotos.length);
    if (error) {
      setModalError(error);
      notify(error, 'error');
      e.target.value = '';
      return;
    }
    setAfterPhotos((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  const handleCaptureGps = () => {
    setGpsStatusMsg(null);
    if (!navigator.geolocation) {
      setGpsStatusMsg('Peramban tidak mendukung GPS perangkat. Bukti tetap dapat dikirim.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeviceCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocatingGps(false);
        setGpsStatusMsg('Koordinat GPS perangkat berhasil dicatat.');
      },
      () => {
        setLocatingGps(false);
        setGpsStatusMsg('Izin GPS ditolak atau tidak tersedia. Bukti tetap dapat dikirim.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const openTaskModal = (task: Report, initialModalTab: 'progress' | 'evidence' = 'progress') => {
    setSelectedTaskId(task.id);
    setTaskSnapshot(task);
    setModalTab(initialModalTab);
    setModalError(null);
    setModalSuccess(null);
    setGpsStatusMsg(null);
    setProgressNote('');
    setProgressPhotos([]);
    setAfterNote('');
    setAfterPhotos([]);
    setSimulateFarGps(false);
    setDeviceCoords(null);
  };

  const handleTabChange = (nextTab: PetugasTab) => {
    setTab(nextTab);
    setServerSearch('');
    setServerStatusGroup('ALL');
    setServerSort('newest');
    setServerPage(1);
  };

  const displayedList = isServerTab
    ? (officerTabQuery.data?.reports ?? (tab === 'reopened' ? reopenedTasks : activeTasks))
    : tab === 'reopened'
      ? reopenedTasks
      : tab === 'active'
        ? activeTasks
        : allAssigned;

  const selectedTask = useMemo(() => {
    if (!selectedTaskId) return null;
    const liveMatch =
      displayedList.find((t) => t.id === selectedTaskId) ??
      allAssigned.find((t) => t.id === selectedTaskId) ??
      null;
    if (taskSnapshot && taskSnapshot.id === selectedTaskId) {
      if (!liveMatch) return taskSnapshot;
      const snapProgressCount = taskSnapshot.photos.filter((p) => p.type === 'PROGRESS').length;
      const liveProgressCount = liveMatch.photos.filter((p) => p.type === 'PROGRESS').length;
      return snapProgressCount > liveProgressCount ? taskSnapshot : liveMatch;
    }
    return liveMatch;
  }, [selectedTaskId, displayedList, allAssigned, taskSnapshot]);

  const savedProgressPhotos = useMemo(
    () => (selectedTask?.photos ?? []).filter((p) => p.type === 'PROGRESS'),
    [selectedTask],
  );
  const progressNoteLen = progressNote.trim().length;
  const afterNoteLen = afterNote.trim().length;
  const canSaveProgress = progressNoteLen >= 10;
  const canSubmitEvidence = afterPhotos.length >= 1 && afterNoteLen >= 20;

  const serverStatusCounts = useMemo(
    () => buildStatusGroupCounts(overviewQuery.data?.countsByStatus, overviewQuery.data?.totalReports),
    [overviewQuery.data?.countsByStatus, overviewQuery.data?.totalReports],
  );

  const serverMode: ReportsTableServerMode | undefined = isServerTab
    ? {
        meta: officerTabQuery.data?.meta ?? {
          currentPage: serverPage,
          lastPage: 1,
          perPage: serverPageSize,
          total: displayedList.length,
        },
        search: serverSearch,
        statusGroup: serverStatusGroup,
        sortBy: serverSort,
        pageSize: serverPageSize,
        isLoading: officerTabQuery.isFetching,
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
      roleBadge="PETUGAS LAPANGAN"
      unitLabel={user?.name ?? 'Tim Teknis'}
      workspaceTitle={
        tab === 'dashboard'
          ? 'Dashboard Petugas Lapangan'
          : tab === 'active'
            ? 'Tugas Lapangan Aktif'
            : tab === 'reopened'
              ? 'Perlu Dikerjakan Ulang'
              : 'Semua Tiket Tugas Saya'
      }
      workspaceSubtitle="Pantau lokasi tugas pada peta, perbarui progres pengerjaan, dan unggah foto hasil perbaikan untuk dikonfirmasi warga."
      escrowNotice="Setelah foto bukti perbaikan diunggah, laporan akan menunggu konfirmasi warga (tidak bisa ditutup sepihak)."
      activeNav={tab}
      onSelectNav={handleTabChange}
      navItems={[
        {
          id: 'dashboard',
          group: 'Ringkasan',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'active',
          group: 'Tugas Lapangan',
          label: 'Tugas Aktif',
          count: activeTasks.length,
          icon: <Wrench className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'reopened',
          group: 'Tugas Lapangan',
          label: 'Dikerjakan Ulang',
          count: reopenedTasks.length,
          alert: true,
          icon: <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'all',
          group: 'Arsip',
          label: 'Semua Tiket',
          count: allAssigned.length,
          icon: <ListChecks className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      {tasksQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : tab === 'dashboard' ? (
        <RoleDashboardOverview
          reports={allAssigned}
          categories={categories}
          overview={overviewQuery.data}
          heading="Ringkasan Tugas Lapangan"
          subheading="Sebaran laporan yang ditugaskan kepada Anda menurut kategori dan status di peta."
          actionSlot={
            <Button variant="primary" onClick={() => handleTabChange('active')}>
              Buka Tugas Aktif ({activeTasks.length})
            </Button>
          }
          onSelectMapReport={(r) => {
            if (r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT') {
              openTaskModal(r);
            }
          }}
        />
      ) : (
        <ReportsTable
          key={tab}
          reports={displayedList}
          categories={categories}
          districts={districts}
          villages={villages}
          showStatusFilter={tab === 'all'}
          serverMode={serverMode}
          emptyMessage="Belum ada tugas lapangan pada daftar ini."
          renderRowAction={(report) =>
            report.status === 'IN_PROGRESS' || report.status === 'REOPENED_BY_AUDIT' ? (
              <TableActionButton
                intent="emerald"
                title="Kerjakan dan unggah bukti perbaikan"
                icon={
                  <Wrench
                    className="h-3.5 w-3.5 shrink-0 text-[#A7F3D0] transition-transform duration-150 group-hover:rotate-12 group-hover:text-white"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                }
                onClick={() => openTaskModal(report)}
              >
                Kerjakan
              </TableActionButton>
            ) : null
          }
        />
      )}

      {/* Modal Kerja & Unggah Foto Hasil Perbaikan */}
      <ModalDialog
        open={Boolean(selectedTask)}
        onClose={closeTaskModal}
        title={selectedTask ? `Penanganan ${selectedTask.ticketCode}` : 'Penanganan Tugas'}
        className="w-[min(760px,calc(100vw-24px))] max-w-3xl"
      >
        {selectedTask && (
          <div className="space-y-5 text-[15px]">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusIndicator status={selectedTask.status} compact />
                  <SlaCountdown report={selectedTask} serverTime={serverTime} compact />
                </div>
                <h3 className="font-bold text-[#112B44]">{selectedTask.title}</h3>
                <p className="text-[13.5px] text-[#5B687A]">{selectedTask.addressHint}</p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedTask.latitude},${selectedTask.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg border border-[#CDD5E0] bg-white px-4 text-[13.5px] font-semibold text-[#112B44] no-underline hover:border-[#112B44]"
              >
                <Navigation className="h-4 w-4 text-[#077A57]" strokeWidth={1.85} />
                Buka Google Maps
              </a>
            </div>

            {/* 2 Clear Tabs: Update Progres vs Selesaikan & Kirim Bukti ke Warga */}
            <div
              role="tablist"
              aria-label="Tahap penanganan tugas lapangan"
              className="grid grid-cols-1 gap-2 rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-1.5 sm:grid-cols-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'progress'}
                onClick={() => {
                  setModalTab('progress');
                  setModalError(null);
                }}
                className={
                  modalTab === 'progress'
                    ? 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#112B44] bg-[#112B44] px-3.5 text-[13.5px] font-bold text-white shadow-2xs transition-colors'
                    : 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-transparent px-3.5 text-[13.5px] font-semibold text-[#425466] transition-colors hover:bg-white hover:text-[#112B44]'
                }
              >
                <ClipboardList className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Update Progres</span>
                {savedProgressPhotos.length > 0 && (
                  <span
                    className={
                      modalTab === 'progress'
                        ? 'rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums'
                        : 'rounded-full bg-[#E2E8F0] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#112B44] tabular-nums'
                    }
                  >
                    {savedProgressPhotos.length} foto
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'evidence'}
                onClick={() => {
                  setModalTab('evidence');
                  setModalError(null);
                  setModalSuccess(null);
                }}
                className={
                  modalTab === 'evidence'
                    ? 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#077A57] bg-[#077A57] px-3.5 text-[13.5px] font-bold text-white shadow-2xs transition-colors'
                    : 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-transparent px-3.5 text-[13.5px] font-semibold text-[#425466] transition-colors hover:bg-white hover:text-[#112B44]'
                }
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Selesaikan &amp; Kirim Bukti ke Warga</span>
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[13.5px] font-medium text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}

            {modalTab === 'progress' ? (
              <div role="tabpanel" aria-label="Update Progres Lapangan" className="space-y-4">
                {modalSuccess && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-[13.5px] font-medium text-[#065F46]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#077A57]" aria-hidden="true" />
                      <span>{modalSuccess}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModalTab('evidence');
                        setModalSuccess(null);
                        setModalError(null);
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#077A57]/30 bg-white px-2.5 py-1.5 text-xs font-bold text-[#065F46] hover:bg-[#D1FAE5]"
                    >
                      <span>Lanjut Kirim Bukti Selesai</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="petugas-prog" className="block font-semibold text-[#112B44]">
                      Catatan Progres Lapangan
                    </label>
                    <span
                      className={
                        canSaveProgress
                          ? 'font-mono text-xs font-bold text-[#077A57] tabular-nums'
                          : 'font-mono text-xs font-semibold text-[#B45309] tabular-nums'
                      }
                    >
                      {progressNoteLen}/10 karakter minimal
                    </span>
                  </div>
                  <Textarea
                    id="petugas-prog"
                    rows={3}
                    value={progressNote}
                    onChange={(e) => {
                      setProgressNote(e.target.value);
                      if (modalError) setModalError(null);
                    }}
                    placeholder="Contoh: Tim tiba di lokasi dan sedang mengganti komponen lampu..."
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-[13.5px] font-semibold text-[#112B44]">
                    Foto Progres Baru (opsional, maks. 3 foto JPG/PNG/WEBP, maks. 5 MB)
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {progressPhotos.map((photo, idx) => (
                      <div
                        key={idx}
                        className="relative h-18 w-24 overflow-clip rounded-lg border border-[#DCE3EC]"
                      >
                        <img
                          src={photo.previewUrl}
                          alt={`Foto progres baru ${idx + 1}`}
                          className="block h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setProgressPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="Hapus foto progres"
                          className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-[#112B44]/85 text-white border-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {progressPhotos.length < 3 && (
                      <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#7B8FA6] bg-[#F4F7FA] px-3.5 text-[13px] font-semibold text-[#112B44] hover:bg-[#EBF1F6]">
                        <Camera className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
                        <span>Pilih Foto Progres ({progressPhotos.length}/3)</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          onChange={handleProgressFile}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Saved Progress Photos Gallery so uploaded progress photos stay visible */}
                {savedProgressPhotos.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[#112B44]">
                        Foto Progres Tersimpan ({savedProgressPhotos.length})
                      </span>
                      <span className="text-[11.5px] font-medium text-[#077A57]">
                        Tercatat di sistem
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {savedProgressPhotos.map((photo, idx) => (
                        <a
                          key={photo.id || idx}
                          href={photo.url}
                          target="_blank"
                          rel="noreferrer"
                          className="group relative block aspect-[4/3] overflow-clip rounded-lg border border-[#DCE3EC] bg-white"
                          title="Buka foto progres ukuran penuh"
                        >
                          <img
                            src={photo.url}
                            alt={`Foto progres tersimpan ${idx + 1}`}
                            loading="lazy"
                            className="block h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                          <span className="absolute right-1 bottom-1 inline-flex h-5 w-5 items-center justify-center rounded bg-[#112B44]/80 text-white">
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EDF3] pt-4">
                  <p className="m-0 text-xs text-[#64748B]">
                    {canSaveProgress
                      ? 'Siap menyimpan catatan dan foto progres tanpa menghentikan SLA.'
                      : 'Tulis minimal 10 karakter catatan progres agar tombol Simpan aktif.'}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={closeTaskModal}>
                      Tutup
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!canSaveProgress}
                      isLoading={progressMut.isPending}
                      onClick={() => progressMut.mutate(selectedTask.id)}
                    >
                      Simpan Catatan Progres
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div role="tabpanel" aria-label="Kirim Bukti Hasil Perbaikan" className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#112B44]">
                      Unggah Foto Hasil Perbaikan (1–3 Foto)
                    </div>
                    <span
                      className={
                        afterPhotos.length >= 1
                          ? 'font-mono text-xs font-bold text-[#077A57] tabular-nums'
                          : 'font-mono text-xs font-semibold text-[#B45309] tabular-nums'
                      }
                    >
                      {afterPhotos.length}/3 foto dipilih
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {afterPhotos.map((photo, idx) => (
                      <div
                        key={idx}
                        className="relative h-20 w-28 overflow-clip rounded-xl border border-[#DCE3EC]"
                      >
                        <img
                          src={photo.previewUrl}
                          alt={`Foto hasil ${idx + 1}`}
                          className="block h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setAfterPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="Hapus foto hasil perbaikan"
                          className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-[#112B44]/85 text-white border-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    {afterPhotos.length < 3 && (
                      <label className="flex h-20 w-44 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#7B8FA6] bg-[#F4F7FA] text-[13.5px] font-semibold text-[#112B44] hover:bg-[#EBF1F6]">
                        <Camera className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
                        <span>Pilih Foto Selesai</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          onChange={handleAfterFile}
                          className="sr-only"
                        />
                      </label>
                    )}

                    {!liveMode && afterPhotos.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setAfterPhotos([{ previewUrl: '/images/pju-after.jpg' }])}
                        className="cursor-pointer border-0 bg-transparent text-[14px] font-semibold text-[#077A57] hover:underline"
                      >
                        Gunakan contoh foto hasil perbaikan
                      </button>
                    )}
                  </div>
                </div>

                {liveMode ? (
                  <div className="space-y-1.5 rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#425466]">
                        {deviceCoords ? (
                          <>
                            GPS perangkat tercatat:{' '}
                            <strong className="font-mono text-[#065F46]">
                              {deviceCoords.lat}, {deviceCoords.lng}
                            </strong>
                          </>
                        ) : (
                          'GPS perangkat opsional sebagai cadangan jika EXIF foto tidak tersedia.'
                        )}
                      </span>
                      <Button
                        size="xs"
                        variant="outline"
                        isLoading={locatingGps}
                        onClick={handleCaptureGps}
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        <span>Ambil GPS Perangkat</span>
                      </Button>
                    </div>
                    {gpsStatusMsg && (
                      <p className="m-0 text-xs font-medium text-[#077A57]">{gpsStatusMsg}</p>
                    )}
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center gap-2.5 text-[14px] text-[#425466]">
                    <input
                      type="checkbox"
                      checked={simulateFarGps}
                      onChange={(e) => setSimulateFarGps(e.target.checked)}
                      className="h-4 w-4 accent-[#112B44]"
                    />
                    <span>Simulasikan foto diambil jauh dari lokasi (uji peringatan jarak)</span>
                  </label>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="petugas-after-note" className="block font-semibold text-[#112B44]">
                      Keterangan Hasil Perbaikan
                    </label>
                    <span
                      className={
                        afterNoteLen >= 20
                          ? 'font-mono text-xs font-bold text-[#077A57] tabular-nums'
                          : 'font-mono text-xs font-semibold text-[#B45309] tabular-nums'
                      }
                    >
                      {afterNoteLen}/20 karakter minimal
                    </span>
                  </div>
                  <Textarea
                    id="petugas-after-note"
                    rows={3}
                    value={afterNote}
                    onChange={(e) => {
                      setAfterNote(e.target.value);
                      if (modalError) setModalError(null);
                    }}
                    placeholder="Jelaskan perbaikan yang telah dikerjakan di lapangan (minimal 20 karakter)..."
                  />
                </div>

                {/* Clear requirement checklist directly above submit button */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#425466]">Syarat kirim bukti:</span>
                  <span
                    className={
                      afterPhotos.length >= 1
                        ? 'inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#065F46] tabular-nums'
                        : 'inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 font-semibold text-[#92400E] tabular-nums'
                    }
                  >
                    {afterPhotos.length >= 1 ? (
                      <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" aria-hidden="true" />
                    )}
                    <span>Foto selesai ({Math.min(afterPhotos.length, 1)}/1)</span>
                  </span>
                  <span
                    className={
                      afterNoteLen >= 20
                        ? 'inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#065F46] tabular-nums'
                        : 'inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 font-semibold text-[#92400E] tabular-nums'
                    }
                  >
                    {afterNoteLen >= 20 ? (
                      <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" aria-hidden="true" />
                    )}
                    <span>Keterangan ({Math.min(afterNoteLen, 20)}/20 karakter)</span>
                  </span>
                </div>

                <div className="flex justify-end gap-2.5 border-t border-[#E8EDF3] pt-3">
                  <Button variant="outline" onClick={closeTaskModal}>
                    Batal
                  </Button>
                  <Button
                    variant="emerald"
                    disabled={!canSubmitEvidence}
                    isLoading={uploadMut.isPending}
                    onClick={() => uploadMut.mutate(selectedTask)}
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                    <span>Kirim Bukti ke Warga</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </WorkspaceShell>
  );
}
