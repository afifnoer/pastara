import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Camera,
  Check,
  ChevronUp,
  FileText,
  MapPin,
  ShieldCheck,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { AuditTimeline } from '@/components/tickets/AuditTimeline';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { TicketLifecycleBar } from '@/components/tickets/TicketLifecycleBar';
import { useAuth } from '@/context/AuthContext';
import { validatePhotoFiles } from '@/lib/fileUpload';
import { resolveTicketBackNavigation } from '@/lib/navigation';
import { maskCitizenName } from '@/lib/piiSanitizer';
import { formatWib } from '@/lib/sla';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type PhotoUploadItem } from '@/types/pastara';
import { cn } from '@/lib/cn';

export default function TicketDetailPage() {
  const { code = '' } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const backNav = resolveTicketBackNavigation(location.state);
  const secretToken = searchParams.get('token') ?? undefined;
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [vetoOpen, setVetoOpen] = useState(false);
  const [vetoReason, setVetoReason] = useState('');
  const [vetoPhotos, setVetoPhotos] = useState<PhotoUploadItem[]>([]);
  const [vetoError, setVetoError] = useState<string | null>(null);

  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [speedScore, setSpeedScore] = useState(5);
  const [qualityScore, setQualityScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  const liveMode = isLiveApiMode();

  const detailQuery = useQuery({
    queryKey: ['ticket-detail', code, secretToken],
    queryFn: () => pastaraService.getReportDetail(code, secretToken),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const upvoteMut = useMutation({
    mutationFn: (id: string) => pastaraService.upvoteReport(id),
    onSuccess: () => {
      notify('Dukungan +1 tercatat dan Anda otomatis memantau tiket ini.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['ticket-detail', code] });
      void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['public-map-markers'] });
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-reports'] });
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal mendukung.', 'error'),
  });

  const signOffMut = useMutation({
    mutationFn: (payload: {
      decision: 'APPROVE' | 'REJECT';
      reason?: string;
      photos?: PhotoUploadItem[];
    }) =>
      pastaraService.submitCitizenSignOff({
        reportId: detailQuery.data!.report.id,
        ticketCode: detailQuery.data!.report.ticketCode,
        decision: payload.decision,
        reason: payload.reason,
        counterPhotos: payload.photos?.map((p) => p.previewUrl),
        counterPhotoFiles: payload.photos?.map((p) => p.file).filter((f): f is File => Boolean(f)),
        secretToken,
      }),
    onSuccess: (updated, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['ticket-detail', code] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['public-scorecard'] });
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      if (vars.decision === 'APPROVE') {
        setConfirmApproveOpen(false);
        notify(`Tiket ${updated.ticketCode} disahkan tuntas.`, 'success');
        if (
          updated.permissions?.canRate ||
          user?.id === updated.reporterId ||
          Boolean(secretToken)
        ) {
          setRatingModalOpen(true);
        }
      } else {
        setVetoOpen(false);
        setVetoReason('');
        setVetoPhotos([]);
        notify('Sanggahan dikirim. Tiket masuk status Sengketa untuk sidang Inspektorat.', 'info');
      }
    },
    onError: (err) => {
      if (err instanceof PastaraApiError) {
        const firstField = err.fields ? Object.values(err.fields)[0] : undefined;
        const message = firstField || err.message;
        setVetoError(message);
        notify(message, 'error');
      } else {
        setVetoError('Gagal mengirim keputusan.');
        notify('Gagal mengirim keputusan.', 'error');
      }
    },
  });

  const ratingMut = useMutation({
    mutationFn: () =>
      pastaraService.submitMicroRating({
        reportId: detailQuery.data!.report.id,
        ticketCode: detailQuery.data!.report.ticketCode,
        speedScore,
        physicalQualityScore: qualityScore,
        comment: ratingComment,
        secretToken,
      }),
    onSuccess: () => {
      setRatingModalOpen(false);
      notify('Penilaian Anda telah dicatat pada Indeks Mutu Fisik OPD.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['ticket-detail', code] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['public-scorecard'] });
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menyimpan rating.', 'error'),
  });

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[1380px] space-y-5 px-4 py-10 sm:px-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="Tiket tidak ditemukan"
          description="Kode tiket tidak terdaftar atau merupakan laporan rahasia yang memerlukan token valid."
          action={
            <Link
              to="/lacak"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#112B44] px-4 text-sm font-semibold text-white no-underline hover:bg-[#1A3D5F]"
            >
              Kembali ke Lacak Tiket
            </Link>
          }
        />
      </div>
    );
  }

  const { report, auditLogs, serverTime, canSignOffByToken } = detailQuery.data;
  const units = masterQuery.data?.units ?? [];
  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];

  const unitName = units.find((u) => u.id === report.opdUnitId)?.name ?? 'Unit Kerja';
  const categoryName = categories.find((c) => c.id === report.categoryId)?.name ?? 'Laporan';
  const districtName = districts.find((d) => d.id === report.districtId)?.name ?? '';
  const villageName = villages.find((v) => v.id === report.villageId)?.name ?? '';

  const isOwnReport = report.isOwnReport ?? (user ? user.id === report.reporterId : false);
  const hasUpvoted = report.hasUpvoted ?? (user ? report.upvoterIds.includes(user.id) : false);

  const canSignOff =
    report.permissions !== undefined
      ? report.permissions.canSignOff
      : report.status === 'PENDING_CITIZEN_SIGN_OFF' &&
        (canSignOffByToken || (user?.role === 'WARGA' && user.id === report.reporterId));

  const canRateLater =
    report.permissions !== undefined
      ? report.permissions.canRate && !report.rating
      : report.status === 'VERIFIED_CLOSED' &&
        !report.rating &&
        (canSignOffByToken || (user?.role === 'WARGA' && user.id === report.reporterId));

  const reporterDisplay = liveMode
    ? report.reporterName
    : report.isSecret
      ? user?.role === 'INSPEKTORAT' || user?.id === report.reporterId
        ? report.reporterName
        : 'Pelapor Rahasia'
      : maskCitizenName(report.reporterName);

  const handleVetoPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setVetoError(null);
    const { items, error } = await validatePhotoFiles(e.target.files, vetoPhotos.length);
    if (error) {
      setVetoError(error);
      return;
    }
    setVetoPhotos((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  return (
    <div className="bg-[#F4F7FA]">
      <div className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Breadcrumb Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to={backNav.to}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#DDE5EE] bg-white px-3.5 text-sm font-semibold text-[#112B44] hover:bg-[#EBF1F6] no-underline transition-colors"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>{backNav.label}</span>
          </Link>
          <span className="rounded-lg border border-[#DDE5EE] bg-white px-3.5 py-2 font-mono text-sm font-bold text-[#112B44] tabular-nums">
            {report.ticketCode}
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left Main Evidence & Narrative Column (8 cols) */}
          <div className="space-y-6 rounded-2xl border border-[#DDE5EE] bg-white p-6 sm:p-8 lg:col-span-8">
            {/* Status & Editorial Headline */}
            <div className="space-y-3 border-b border-[#DDE5EE] pb-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusIndicator status={report.status} />
                  {report.isSecret && <RiskFlag kind="secret" label="Mode Rahasia" />}
                  {report.isSlaOverdue && <RiskFlag kind="overdue" label="Melewati Batas Waktu" />}
                  {report.isMilestoneOverdue && (
                    <RiskFlag kind="milestone" label="Progres Anggaran Terlambat" />
                  )}
                </div>
                {!report.isSecret && user?.role === 'WARGA' && !isOwnReport && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      upvoteMut.isPending ||
                      hasUpvoted ||
                      (report.permissions !== undefined ? !report.permissions.canUpvote : false)
                    }
                    onClick={() => upvoteMut.mutate(report.id)}
                    className="tabular-nums"
                  >
                    <ChevronUp className="h-4 w-4 text-[#077A57]" strokeWidth={2.2} />
                    <span>
                      {hasUpvoted
                        ? `Anda Mendukung (${report.upvoteCount})`
                        : `Dukung +1 (${report.upvoteCount})`}
                    </span>
                  </Button>
                )}
              </div>

              <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#112B44] sm:text-3xl">
                {report.title}
              </h1>

              <p className="text-sm text-[#475569]">
                {categoryName} · {report.addressHint}
              </p>
            </div>

            {/* Visual State Machine Lifecycle Bar */}
            <TicketLifecycleBar report={report} />

            {/* Interactive Before-After Slider (FR-028) */}
            <BeforeAfterSlider
              photos={report.photos}
              currentCycle={report.currentCycle}
              geotagToleranceMeters={report.geotagToleranceMeters}
            />

            {/* Field Progress Photos (uploaded by officer during IN_PROGRESS) */}
            {(() => {
              const progressPhotos = report.photos.filter((p) => p.type === 'PROGRESS');
              if (progressPhotos.length === 0) return null;
              return (
                <div className="space-y-2.5">
                  <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Dokumentasi Progres Lapangan ({progressPhotos.length})
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {progressPhotos.map((photo, idx) => (
                      <a
                        key={photo.id}
                        href={photo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative aspect-[16/10] overflow-clip rounded-xl border border-[#DDE5EE] bg-[#F4F7FA]"
                      >
                        <img
                          src={photo.url}
                          alt={`Foto progres lapangan ${idx + 1}`}
                          loading="lazy"
                          className="block h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        <span className="absolute bottom-2 left-2 rounded bg-[#112B44]/85 px-2 py-0.5 text-[11px] font-semibold text-white">
                          Progres {idx + 1}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Description & Officer Note */}
            <div className="space-y-5 pt-2">
              <div className="space-y-1.5">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Uraian Laporan Warga
                </h2>
                <p className="text-[15px] leading-relaxed text-[#112B44]">
                  {report.descriptionSanitized}
                </p>
              </div>

              {report.officerLastNote && (
                <div className="space-y-1 rounded-xl border border-[#077A57]/30 bg-[#ECFDF5] p-4">
                  <div className="text-sm font-bold text-[#065F46]">
                    Catatan Tindakan Petugas ({unitName})
                  </div>
                  <p className="text-sm leading-relaxed text-[#112B44]">{report.officerLastNote}</p>
                </div>
              )}

              {report.status === 'REJECTED' && report.rejectionNote && (
                <div className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4 space-y-1 text-sm">
                  <div className="font-bold text-[#112B44]">Alasan Penolakan</div>
                  <p className="text-[#475569] leading-relaxed">{report.rejectionNote}</p>
                </div>
              )}
            </div>

            {/* Jalur 2 APBD Transparency Schedule */}
            {report.budgetSchedule && (
              <section className="space-y-3.5 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/75 p-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 font-display text-base font-bold text-[#1E40AF]">
                    <Calendar className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>
                      Komitmen Anggaran APBD {report.budgetSchedule.fiscalYear}, Target{' '}
                      {report.budgetSchedule.targetQuarter}
                    </span>
                  </div>
                  <span className="rounded-md bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#1E40AF]">
                    {report.budgetSchedule.proposalRefNumber}
                  </span>
                </div>
                {report.budgetSchedule.notes && (
                  <p className="text-[#1E3A8A] leading-relaxed">{report.budgetSchedule.notes}</p>
                )}
                {report.budgetSchedule.estimatedBudget != null && (
                  <div className="text-xs font-semibold text-[#1E3A8A] tabular-nums">
                    Estimasi anggaran:{' '}
                    <span className="font-mono font-bold">
                      {new Intl.NumberFormat('id-ID', {
                        style: 'currency',
                        currency: 'IDR',
                        maximumFractionDigits: 0,
                      }).format(report.budgetSchedule.estimatedBudget)}
                    </span>
                  </div>
                )}
                {(report.budgetSchedule.documentProofName || report.budgetSchedule.documentProofUrl) && (
                  <div className="font-mono text-xs font-semibold text-[#1E40AF]">
                    Dokumen bukti usulan:{' '}
                    {report.budgetSchedule.documentProofUrl ? (
                      <a
                        href={report.budgetSchedule.documentProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-[#1E3A8A]"
                      >
                        {report.budgetSchedule.documentProofName || 'Unduh Dokumen APBD'}
                      </a>
                    ) : (
                      <span>{report.budgetSchedule.documentProofName}</span>
                    )}
                  </div>
                )}
                {report.budgetSchedule.milestones.length > 0 && (
                  <div className="space-y-2.5 border-t border-[#BFDBFE] pt-3.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">
                      Riwayat Perkembangan Anggaran
                    </div>
                    {report.budgetSchedule.milestones.map((ms) => (
                      <div key={ms.id} className="rounded-xl bg-white p-3.5 text-sm">
                        <div className="font-semibold text-[#112B44]">
                          {ms.quarterLabel} ·{' '}
                          <span className="text-xs font-medium text-[#425466]">{ms.actorLabel}</span> ·{' '}
                          <span className="font-mono text-xs font-normal text-[#64748B]">
                            {formatWib(ms.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-[#475569]">{ms.note}</p>
                        {ms.documentUrl && (
                          <a
                            href={ms.documentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-block font-mono text-xs font-semibold text-[#1E40AF] underline"
                          >
                            Lampiran: {ms.documentName || 'Lihat Berkas'}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Citizen Escrow Sign-Off Decision Bar (FR-029, FR-030, D-02) */}
            {canSignOff && (
              <section className="space-y-4 rounded-2xl border-2 border-[#0D986E] bg-[#ECFDF5]/75 p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#077A57]">
                      <ShieldCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      <span>Menunggu Konfirmasi Anda</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#112B44]">
                      Apakah Masalah Sudah Selesai Diperbaiki?
                    </h2>
                    <p className="text-sm text-[#475569]">
                      Laporan baru dinyatakan selesai setelah Anda menyetujui, menolak disertai
                      foto bukti, atau batas waktu 72 jam berakhir.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2.5 sm:flex-row shrink-0">
                    <Button variant="dangerOutline" onClick={() => setVetoOpen((v) => !v)}>
                      Tolak, Belum Beres
                    </Button>
                    <Button variant="emerald" onClick={() => setConfirmApproveOpen(true)}>
                      <Check className="h-4 w-4" strokeWidth={2.2} />
                      <span>Setuju, Sudah Selesai</span>
                    </Button>
                  </div>
                </div>

                {vetoOpen && (
                  <div className="space-y-3.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4">
                    <div className="text-sm font-bold text-[#991B1B]">
                      Tolak Hasil Perbaikan (akan diperiksa ulang oleh Inspektorat)
                    </div>
                    {vetoError && (
                      <p role="alert" className="text-sm font-semibold text-[#991B1B]">
                        {vetoError}
                      </p>
                    )}
                    <Textarea
                      value={vetoReason}
                      onChange={(e) => setVetoReason(e.target.value)}
                      placeholder="Jelaskan kondisi lapangan yang belum tuntas (wajib 20–1.000 karakter)..."
                      rows={3}
                    />
                    <div className="flex flex-wrap items-center gap-2.5">
                      {vetoPhotos.map((photo, idx) => (
                        <div
                          key={idx}
                          className="relative h-18 w-24 overflow-clip rounded-lg border border-[#FCA5A5]"
                        >
                          <img
                            src={photo.previewUrl}
                            alt={`Bukti sanggahan ${idx + 1}`}
                            className="block h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setVetoPhotos((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Hapus foto bukti"
                            className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded bg-[#112B44]/85 text-white border-0 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      {vetoPhotos.length < 3 && (
                        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[#7B8FA6] bg-white px-3.5 text-sm font-semibold text-[#112B44]">
                          <Camera className="h-4 w-4" />
                          <span>Unggah 1–3 Foto Terbaru</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleVetoPhotos}
                            className="sr-only"
                          />
                        </label>
                      )}
                      {!liveMode && vetoPhotos.length === 0 && (
                        <button
                          type="button"
                          onClick={() => setVetoPhotos([{ previewUrl: '/images/drain-sidareja.jpg' }])}
                          className="text-sm font-semibold text-[#991B1B] underline cursor-pointer bg-transparent border-0"
                        >
                          Gunakan contoh foto bukti
                        </button>
                      )}
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="danger"
                        isLoading={signOffMut.isPending}
                        onClick={() => {
                          setVetoError(null);
                          if (vetoReason.trim().length < 20) {
                            setVetoError('Alasan penolakan minimal 20 karakter.');
                            return;
                          }
                          if (vetoPhotos.length < 1) {
                            setVetoError('Wajib mengunggah minimal 1 foto kondisi lapangan terbaru.');
                            return;
                          }
                          signOffMut.mutate({
                            decision: 'REJECT',
                            reason: vetoReason,
                            photos: vetoPhotos,
                          });
                        }}
                      >
                        Kirim Sanggahan ke Inspektorat
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Micro-Rating Display or Deferred Prompt (FR-032) */}
            {report.rating ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] px-5 py-3.5 text-sm">
                <div className="font-semibold text-[#112B44]">
                  Penilaian Pelapor: Kecepatan {report.rating.speedScore}/5 · Mutu Fisik{' '}
                  {report.rating.physicalQualityScore}/5
                </div>
                {report.rating.comment && (
                  <span className="text-[#475569]">&ldquo;{report.rating.comment}&rdquo;</span>
                )}
              </div>
            ) : (
              canRateLater && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] px-5 py-3.5 text-sm">
                  <span className="text-[#475569]">
                    Belum memberikan penilaian mutu perbaikan fisik?
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setRatingModalOpen(true)}>
                    <Star className="h-4 w-4" />
                    <span>Beri Penilaian</span>
                  </Button>
                </div>
              )
            )}
          </div>

          {/* Right Sticky Context & Permanent Audit Rail (4 cols) */}
          <aside className="space-y-5 lg:sticky lg:top-22 lg:col-span-4">
            <div className="rounded-2xl border border-[#DDE5EE] bg-white p-5 space-y-4">
              <div className="border-b border-[#DDE5EE] pb-3.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                  Batas Waktu Penanganan
                </div>
                <SlaCountdown report={report} serverTime={serverTime} />
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" strokeWidth={1.75} />
                  <div>
                    <dt className="text-xs text-[#64748B]">Unit Penanggung Jawab</dt>
                    <dd className="font-semibold text-[#112B44]">{unitName}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" strokeWidth={1.75} />
                  <div>
                    <dt className="text-xs text-[#64748B]">Wilayah &amp; Koordinat</dt>
                    <dd className="font-semibold text-[#112B44]">
                      {villageName}, Kec. {districtName}
                    </dd>
                    <dd className="font-mono text-xs text-[#64748B] tabular-nums">
                      {report.latitude}, {report.longitude}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <UserIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" strokeWidth={1.75} />
                  <div>
                    <dt className="text-xs text-[#64748B]">Identitas Pelapor</dt>
                    <dd className="font-semibold text-[#112B44]">{reporterDisplay}</dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-[#DDE5EE] bg-[#F4F7FA] p-5">
              <AuditTimeline logs={auditLogs} />
            </div>
          </aside>
        </div>
      </div>

      {/* Confirmation Dialog for Irreversible Approval (NFR-017) */}
      <ModalDialog
        open={confirmApproveOpen}
        onClose={() => setConfirmApproveOpen(false)}
        title="Konfirmasi Penutupan Tiket Tuntas?"
        description="Setelah Anda menyetujui, status tiket akan ditutup permanen sebagai Tuntas Fisik dan tidak dapat dibatalkan."
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={() => setConfirmApproveOpen(false)}>
            Batal
          </Button>
          <Button
            variant="emerald"
            isLoading={signOffMut.isPending}
            onClick={() => signOffMut.mutate({ decision: 'APPROVE' })}
          >
            Ya, Masalah Sudah Tuntas
          </Button>
        </div>
      </ModalDialog>

      {/* Micro-Rating Dialog (FR-032) */}
      <ModalDialog
        open={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        title="Beri Penilaian Mutu Perbaikan"
        description="Skor Anda langsung memperbarui Indeks Mutu Fisik unit kerja pada Rapor Publik."
      >
        <div className="space-y-4 text-sm">
          {[
            { label: 'Kecepatan Penanganan', value: speedScore, set: setSpeedScore },
            { label: 'Kualitas Hasil Fisik', value: qualityScore, set: setQualityScore },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 border-b border-[#DDE5EE] pb-3.5"
            >
              <span className="font-semibold text-[#112B44]">{row.label}</span>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => row.set(n)}
                    aria-label={`${n} dari 5 bintang`}
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-lg border cursor-pointer',
                      n <= row.value
                        ? 'border-[#D97706] bg-[#FFFBEB] text-[#B45309]'
                        : 'border-[#DDE5EE] bg-white text-[#CBD5E1]',
                    )}
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div>
            <label htmlFor="mr-comment" className="mb-1.5 block font-semibold text-[#112B44]">
              Komentar (opsional)
            </label>
            <Textarea
              id="mr-comment"
              rows={2}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Hasil perbaikan rapi dan sesuai laporan..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRatingModalOpen(false)}>
              Lewati
            </Button>
            <Button variant="primary" isLoading={ratingMut.isPending} onClick={() => ratingMut.mutate()}>
              Kirim Penilaian
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
