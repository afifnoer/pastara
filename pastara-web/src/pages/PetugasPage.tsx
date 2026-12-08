import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LayoutDashboard,
  ListChecks,
  Navigation,
  Trash2,
  Wrench,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { TableActionButton } from '@/components/tickets/TableActionButtons';
import { Button } from '@/components/ui/Button';
import { Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { readValidatedPhotos } from '@/lib/fileUpload';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type Report } from '@/types/pastara';

type PetugasTab = 'dashboard' | 'active' | 'reopened' | 'all';

export default function PetugasPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = useState<PetugasTab>('dashboard');
  const [selectedTask, setSelectedTask] = useState<Report | null>(null);
  const [progressNote, setProgressNote] = useState('');
  const [afterNote, setAfterNote] = useState('');
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [simulateFarGps, setSimulateFarGps] = useState(false);

  const tasksQuery = useQuery({
    queryKey: ['petugas-tasks'],
    queryFn: () => pastaraService.getPetugasTasks(),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const progressMut = useMutation({
    mutationFn: (reportId: string) =>
      pastaraService.petugasAddProgress({ reportId, note: progressNote }),
    onSuccess: () => {
      notify('Catatan perkembangan lapangan berhasil disimpan.', 'success');
      setProgressNote('');
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menyimpan catatan.', 'error'),
  });

  const uploadMut = useMutation({
    mutationFn: (report: Report) =>
      pastaraService.petugasUploadAfterEvidence({
        reportId: report.id,
        actionNote: afterNote,
        photoDataUrls: afterPhotos,
        capturedLat: report.latitude + (simulateFarGps ? 0.0058 : 0.0002),
        capturedLng: report.longitude + (simulateFarGps ? 0.001 : 0.0001),
      }),
    onSuccess: (res) => {
      setAfterNote('');
      setAfterPhotos([]);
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
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mengirim bukti foto.', 'error'),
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
  const serverTime = tasksQuery.data?.serverTime ?? new Date().toISOString();

  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];

  const handleAfterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const { urls, error } = await readValidatedPhotos(e.target.files, afterPhotos.length);
    if (error) {
      notify(error, 'error');
      return;
    }
    setAfterPhotos((prev) => [...prev, ...urls]);
    e.target.value = '';
  };

  const openTaskModal = (task: Report) => {
    setSelectedTask(task);
    setProgressNote('');
    setAfterNote('');
    setAfterPhotos([]);
    setSimulateFarGps(false);
  };

  const displayedList =
    tab === 'reopened' ? reopenedTasks : tab === 'active' ? activeTasks : allAssigned;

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
      onSelectNav={setTab}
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
          heading="Ringkasan Tugas Lapangan"
          subheading="Sebaran laporan yang ditugaskan kepada Anda menurut kategori dan status di peta."
          actionSlot={
            <Button variant="primary" onClick={() => setTab('active')}>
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
          reports={displayedList}
          categories={categories}
          districts={districts}
          villages={villages}
          showStatusFilter={tab === 'all'}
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
                Catatan Progres Lapangan (opsional)
              </label>
              <Textarea
                id="petugas-prog"
                rows={2}
                value={progressNote}
                onChange={(e) => setProgressNote(e.target.value)}
                placeholder="Contoh: Tim tiba di lokasi dan sedang mengganti komponen lampu..."
              />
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
                {afterPhotos.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative h-20 w-28 overflow-clip rounded-xl border border-[#DCE3EC]"
                  >
                    <img
                      src={url}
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

                {afterPhotos.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setAfterPhotos(['/images/pju-after.jpg'])}
                    className="cursor-pointer border-0 bg-transparent text-[14px] font-semibold text-[#077A57] hover:underline"
                  >
                    Gunakan contoh foto hasil perbaikan
                  </button>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-[14px] text-[#425466]">
                <input
                  type="checkbox"
                  checked={simulateFarGps}
                  onChange={(e) => setSimulateFarGps(e.target.checked)}
                  className="h-4 w-4 accent-[#112B44]"
                />
                <span>Simulasikan foto diambil jauh dari lokasi (uji peringatan jarak)</span>
              </label>

              <div>
                <label htmlFor="petugas-after-note" className="mb-1.5 block font-semibold text-[#112B44]">
                  Keterangan Hasil Perbaikan (minimal 10 karakter)
                </label>
                <Textarea
                  id="petugas-after-note"
                  rows={3}
                  value={afterNote}
                  onChange={(e) => setAfterNote(e.target.value)}
                  placeholder="Jelaskan perbaikan yang telah dikerjakan di lapangan..."
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button variant="outline" onClick={() => setSelectedTask(null)}>
                  Batal
                </Button>
                <Button
                  variant="emerald"
                  disabled={afterPhotos.length < 1 || afterNote.trim().length < 10}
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
