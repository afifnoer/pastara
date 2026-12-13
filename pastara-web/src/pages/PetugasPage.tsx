import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crosshair,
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
  const [selectedTask, setSelectedTask] = useState<Report | null>(null);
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

  const progressMut = useMutation({
    mutationFn: (reportId: string) =>
      pastaraService.petugasAddProgress({
        reportId,
        note: progressNote,
        photoDataUrls: progressPhotos.map((p) => p.previewUrl),
        photoFiles: progressPhotos.map((p) => p.file).filter((f): f is File => Boolean(f)),
      }),
    onSuccess: () => {
      notify('Catatan perkembangan lapangan berhasil disimpan.', 'success');
      setProgressNote('');
      setProgressPhotos([]);
      void queryClient.invalidateQueries({ queryKey: ['petugas-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-tasks'] });
    },
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal menyimpan catatan.'), 'error'),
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
      setSelectedTask(null);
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
    onError: (err) => notify(getApiErrorMessage(err, 'Gagal mengirim bukti foto.'), 'error'),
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
    const { items, error } = await validatePhotoFiles(e.target.files, progressPhotos.length);
    if (error) {
      notify(error, 'error');
      return;
    }
    setProgressPhotos((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  const handleAfterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const { items, error } = await validatePhotoFiles(e.target.files, afterPhotos.length);
    if (error) {
      notify(error, 'error');
      return;
    }
    setAfterPhotos((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      notify('Peramban tidak mendukung GPS perangkat.', 'info');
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
        notify('Koordinat GPS perangkat berhasil dicatat.', 'success');
      },
      () => {
        setLocatingGps(false);
        notify('Izin GPS ditolak atau tidak tersedia. Bukti tetap dapat dikirim.', 'info');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const openTaskModal = (task: Report) => {
    setSelectedTask(task);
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
        onClose={() => setSelectedTask(null)}
        title={selectedTask ? `Penanganan ${selectedTask.ticketCode}` : 'Penanganan Tugas'}
        className="max-w-3xl"
      >
        {selectedTask && (
          <div className="space-y-5 text-[15px]">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusIndicator status={selectedTask.status} compact />
                  <SlaCountdown report={selectedTask} serverTime={serverTime} compact />
                </div>
                <h3 className="font-bold text-[#112B44]">{selectedTask.title}</h3>
                <p className="text-[14px] text-[#5B687A]">{selectedTask.addressHint}</p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedTask.latitude},${selectedTask.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#CDD5E0] bg-white px-4 text-[14px] font-semibold text-[#112B44] no-underline hover:border-[#112B44]"
              >
                <Navigation className="h-4 w-4 text-[#077A57]" strokeWidth={1.85} />
                Buka Google Maps
              </a>
            </div>

            {/* Catatan Progres */}
            <div className="space-y-2.5 border-b border-[#E8EDF3] pb-5">
              <label htmlFor="petugas-prog" className="block font-semibold text-[#112B44]">
                Catatan Progres Lapangan (opsional, minimal 10 karakter)
              </label>
              <Textarea
                id="petugas-prog"
                rows={2}
                value={progressNote}
                onChange={(e) => setProgressNote(e.target.value)}
                placeholder="Contoh: Tim tiba di lokasi dan sedang mengganti komponen lampu..."
              />
              <div className="flex flex-wrap items-center gap-2.5">
                {progressPhotos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative h-14 w-20 overflow-clip rounded-lg border border-[#DCE3EC]"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={`Foto progres ${idx + 1}`}
                      className="block h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setProgressPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus foto progres"
                      className="absolute top-0.5 right-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded bg-[#112B44]/85 text-white border-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {progressPhotos.length < 3 && (
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[#7B8FA6] bg-[#F4F7FA] px-3 text-xs font-semibold text-[#112B44] hover:bg-[#EBF1F6]">
                    <Camera className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.75} />
                    <span>Foto Progres ({progressPhotos.length}/3)</span>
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
              <Button
                size="sm"
                variant="outline"
                disabled={progressNote.trim().length < 10}
                isLoading={progressMut.isPending}
                onClick={() => progressMut.mutate(selectedTask.id)}
              >
                Simpan Catatan Progres
              </Button>
            </div>

            {/* Unggah Bukti Sesudah Perbaikan */}
            <div className="space-y-4">
              <div className="font-bold text-[#112B44]">
                Unggah Foto Hasil Perbaikan (1–3 Foto)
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
                      aria-label="Hapus foto"
                      className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-[#112B44]/85 text-white border-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {afterPhotos.length < 3 && (
                  <label className="flex h-20 w-40 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#7B8FA6] bg-[#F4F7FA] text-[14px] font-semibold text-[#112B44] hover:bg-[#EBF1F6]">
                    <Camera className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
                    <span>Pilih Foto</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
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

              {liveMode ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px]">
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

              <div>
                <label htmlFor="petugas-after-note" className="mb-1.5 block font-semibold text-[#112B44]">
                  Keterangan Hasil Perbaikan (minimal 20 karakter)
                </label>
                <Textarea
                  id="petugas-after-note"
                  rows={3}
                  value={afterNote}
                  onChange={(e) => setAfterNote(e.target.value)}
                  placeholder="Jelaskan perbaikan yang telah dikerjakan di lapangan (minimal 20 karakter)..."
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button variant="outline" onClick={() => setSelectedTask(null)}>
                  Batal
                </Button>
                <Button
                  variant="emerald"
                  disabled={afterPhotos.length < 1 || afterNote.trim().length < 20}
                  isLoading={uploadMut.isPending}
                  onClick={() => uploadMut.mutate(selectedTask)}
                >
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                  <span>Kirim Bukti ke Warga</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </WorkspaceShell>
  );
}
