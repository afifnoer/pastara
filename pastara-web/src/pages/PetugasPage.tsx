import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Navigation,
  Trash2,
  Wrench,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { Button } from '@/components/ui/Button';
import { Skeleton, Textarea } from '@/components/ui/Input';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { readValidatedPhotos } from '@/lib/fileUpload';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type Report } from '@/types/pastara';

export default function PetugasPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = useState<'all' | 'reopened'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState('');
  const [afterNote, setAfterNote] = useState('');
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [simulateFarGps, setSimulateFarGps] = useState(false);

  const tasksQuery = useQuery({
    queryKey: ['petugas-tasks'],
    queryFn: () => pastaraService.getPetugasTasks(),
  });

  const progressMut = useMutation({
    mutationFn: (reportId: string) =>
      pastaraService.petugasAddProgress({ reportId, note: progressNote }),
    onSuccess: () => {
      notify('Catatan progres lapangan ditambahkan ke timeline (SLA tetap berjalan).', 'success');
      setProgressNote('');
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menambah catatan.', 'error'),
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
      setExpandedId(null);
      if (res.geotagWarning) {
        notify(
          `Bukti terkirim ke Escrow dengan peringatan lokasi (${res.distanceMeters ?? '—'} m). Bukti ditandai untuk ditinjau warga & Inspektorat.`,
          'info',
        );
      } else {
        notify(
          'Bukti perbaikan tervalidasi! Tiket terkunci menunggu konfirmasi warga dan SLA dijeda.',
          'success',
        );
      }
      void queryClient.invalidateQueries({ queryKey: ['petugas-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mengunggah bukti.', 'error'),
  });

  const tasks = useMemo(() => tasksQuery.data?.reports ?? [], [tasksQuery.data?.reports]);
  const reopenedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'REOPENED_BY_AUDIT'),
    [tasks],
  );
  const displayedTasks = tab === 'reopened' ? reopenedTasks : tasks;
  const serverTime = tasksQuery.data?.serverTime ?? new Date().toISOString();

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

  return (
    <WorkspaceShell
      roleBadge="PETUGAS LAPANGAN"
      unitLabel={user?.name ?? 'Tim Teknis'}
      workspaceTitle="Tugas Lapangan Aktif"
      workspaceSubtitle="Diurutkan otomatis berdasarkan sisa waktu SLA tersedikit. Unggah foto bukti perbaikan ber-geotag untuk mengunci tiket ke Escrow Konfirmasi Warga."
      escrowNotice="Unggah bukti foto perbaikan menjeda timer SLA hingga pelapor menyetujui atau mengajukan sanggahan."
      activeNav={tab}
      onSelectNav={setTab}
      navItems={[
        {
          id: 'all',
          label: 'Semua Tugas Aktif',
          count: tasks.length,
          icon: <Wrench className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'reopened',
          label: 'Pengerjaan Ulang Audit',
          count: reopenedTasks.length,
          alert: true,
          icon: <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      <div className="mx-auto max-w-4xl space-y-4">
        {tasksQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : displayedTasks.length === 0 ? (
          <div className="rounded-2xl border border-[#DDE5EE] bg-white">
            <EmptyState
              icon={<Wrench className="h-5 w-5" />}
              title="Tidak ada tugas aktif"
              description="Seluruh tugas pada antrean ini telah selesai atau menunggu konfirmasi warga."
            />
          </div>
        ) : (
          displayedTasks.map((task) => {
            const isExpanded = expandedId === task.id;
            const beforePhoto =
              task.photos.find((p) => p.type === 'BEFORE')?.url ?? '/images/pju-night-alt.jpg';
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${task.latitude},${task.longitude}`;
            return (
              <article
                key={task.id}
                className="rounded-2xl border border-[#DDE5EE] bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE5EE] pb-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#475569]">
                      {task.ticketCode}
                    </span>
                    <StatusIndicator status={task.status} compact />
                    {task.isSecret && <RiskFlag kind="secret" label="Rahasia" />}
                  </div>
                  <SlaCountdown report={task} serverTime={serverTime} compact />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <img
                    src={beforePhoto}
                    alt={task.title}
                    className="block h-36 w-full rounded-xl border border-[#DDE5EE] object-cover sm:col-span-4"
                  />
                  <div className="space-y-2 sm:col-span-8">
                    <h2 className="font-display text-lg font-extrabold text-[#112B44]">
                      {task.title}
                    </h2>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {task.descriptionSanitized}
                    </p>
                    <div className="text-xs font-medium text-[#64748B]">
                      {task.addressHint} · Toleransi geotag foto:{' '}
                      <span className="font-mono font-bold text-[#112B44]">
                        {task.geotagToleranceMeters} m
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3.5 text-sm font-semibold text-[#112B44] hover:bg-[#F4F7FA] no-underline"
                  >
                    <Navigation className="h-4 w-4" strokeWidth={1.75} />
                    <span>Buka Google Maps</span>
                  </a>
                  <Link
                    to={`/tiket/${task.ticketCode}`}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#DDE5EE] bg-[#F4F7FA] px-3.5 text-sm font-semibold text-[#112B44] hover:bg-[#EBF1F6] no-underline"
                  >
                    Detail &amp; Foto Awal
                  </Link>
                  <Button
                    variant={isExpanded ? 'outline' : 'emerald'}
                    onClick={() => setExpandedId(isExpanded ? null : task.id)}
                  >
                    {isExpanded ? 'Tutup Panel' : 'Unggah Bukti Selesai'}
                  </Button>
                </div>

                {isExpanded && (
                  <div className="space-y-5 border-t border-[#DDE5EE] pt-5 text-sm">
                    <div className="space-y-2.5">
                      <label className="block font-semibold text-[#112B44]">
                        Catatan Progres Lapangan (opsional, tidak menjeda SLA)
                      </label>
                      <Textarea
                        rows={2}
                        value={progressNote}
                        onChange={(e) => setProgressNote(e.target.value)}
                        placeholder="Contoh: Tim tiba di lokasi dan sedang menyiapkan material..."
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={progressNote.trim().length < 10}
                        isLoading={progressMut.isPending}
                        onClick={() => progressMut.mutate(task.id)}
                      >
                        Simpan Catatan Progres
                      </Button>
                    </div>

                    <div className="space-y-3.5 border-t border-[#DDE5EE] pt-5">
                      <div className="font-display text-base font-bold text-[#112B44]">
                        Unggah Bukti Sesudah Perbaikan (1–3 Foto · Mengunci ke Escrow)
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {afterPhotos.map((url, idx) => (
                          <div
                            key={idx}
                            className="relative h-20 w-28 overflow-clip rounded-xl border border-[#DDE5EE]"
                          >
                            <img
                              src={url}
                              alt={`Foto sesudah ${idx + 1}`}
                              className="block h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setAfterPhotos((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Hapus foto"
                              className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded bg-[#112B44]/85 text-white border-0 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                        {afterPhotos.length < 3 && (
                          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#7B8FA6] bg-[#F4F7FA] px-4 font-semibold text-[#112B44] hover:bg-[#EBF1F6]">
                            <Camera className="h-4 w-4" />
                            <span>Ambil / Pilih Foto</span>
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
                            className="font-semibold text-[#077A57] underline bg-transparent border-0 cursor-pointer"
                          >
                            Gunakan contoh foto perbaikan
                          </button>
                        )}
                      </div>

                      <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#475569]">
                        <input
                          type="checkbox"
                          checked={simulateFarGps}
                          onChange={(e) => setSimulateFarGps(e.target.checked)}
                          className="h-4 w-4 accent-[#112B44]"
                        />
                        <span>
                          Simulasikan lokasi foto di luar toleransi (untuk uji lencana peringatan
                          geotag)
                        </span>
                      </label>

                      <Textarea
                        rows={2}
                        value={afterNote}
                        onChange={(e) => setAfterNote(e.target.value)}
                        placeholder="Catatan tindakan perbaikan lapangan (wajib 20–1.000 karakter)..."
                      />

                      <Button
                        size="lg"
                        variant="emerald"
                        className="w-full"
                        disabled={afterPhotos.length < 1 || afterNote.trim().length < 20}
                        isLoading={uploadMut.isPending}
                        onClick={() => uploadMut.mutate(task)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Kirim Bukti ke Escrow Konfirmasi Warga</span>
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </WorkspaceShell>
  );
}
