import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileEdit, MapPin, Search, Wrench } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { pastaraService } from '@/services/pastaraService';

const THREE_STEPS = [
  {
    number: '01',
    title: 'Laporkan',
    description:
      'Kirim foto masalah di sekitar Anda dan tandai lokasinya di peta. Laporan langsung diteruskan ke dinas terkait.',
    icon: FileEdit,
  },
  {
    number: '02',
    title: 'Ditangani',
    description:
      'Petugas turun ke lapangan untuk memperbaiki masalah dan mengunggah foto hasil perbaikan dari lokasi.',
    icon: Wrench,
  },
  {
    number: '03',
    title: 'Konfirmasi Warga',
    description:
      'Laporan baru dianggap selesai setelah Anda memeriksa hasilnya. Jika belum beres, Anda bisa menolaknya.',
    icon: CheckCircle2,
  },
] as const;

export default function HomePage() {
  const navigate = useNavigate();
  const [quickCode, setQuickCode] = useState('');

  const portalQuery = useQuery({
    queryKey: ['public-portal'],
    queryFn: () => pastaraService.getPublicPortalData(),
  });

  const stats = portalQuery.data?.stats;
  const reports = useMemo(() => portalQuery.data?.reports ?? [], [portalQuery.data?.reports]);
  const scorecards = useMemo(() => portalQuery.data?.scorecards ?? [], [portalQuery.data?.scorecards]);

  const avgScore = useMemo(() => {
    const scored = scorecards.filter((s) => s.complianceScore !== null);
    if (scored.length === 0) return 0;
    return Math.round(
      scored.reduce((acc, s) => acc + (s.complianceScore ?? 0), 0) / scored.length,
    );
  }, [scorecards]);

  const heroCase = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-PJU20491') ?? reports[0] ?? null,
    [reports],
  );

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickCode.trim().toUpperCase();
    if (!cleaned) {
      navigate('/lacak');
      return;
    }
    navigate(`/tiket/${encodeURIComponent(cleaned)}`);
  };

  const activeCount = stats
    ? stats.inProgress + stats.pendingVerification + stats.pendingSignOff
    : 0;

  return (
    <div className="bg-white">
      {/* 1. HERO: 1 Pesan Utama, 1 Tombol Utama, Akses Lacak Laporan, 1 Foto Bukti Nyata */}
      <section className="relative overflow-clip border-b border-[#DCE3EC] bg-white">
        <CilacapTopoPattern className="pointer-events-none absolute inset-0 h-full w-full opacity-55" />

        <div className="relative mx-auto max-w-[1280px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Kolom Kiri — Fokus Pesan & Aksi */}
            <div className="space-y-7 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE3EC] bg-[#F4F7FA] px-4 py-1.5 text-[14px] font-semibold text-[#112B44]">
                <span className="h-2 w-2 rounded-full bg-[#0D986E]" aria-hidden="true" />
                Layanan Pengaduan Resmi Kabupaten Cilacap
              </div>

              <h1 className="font-display text-[36px] leading-[1.15] font-extrabold tracking-tight text-[#112B44] sm:text-[46px]">
                Laporkan masalah di sekitar Anda, pastikan benar-benar selesai.
              </h1>

              <p className="max-w-xl text-[17px] leading-relaxed text-[#425466]">
                Sampaikan keluhan jalan rusak, lampu jalan mati, atau saluran tersumbat. Anda bisa
                memantau prosesnya dan mengonfirmasi sendiri saat perbaikan selesai.
              </p>

              {/* Satu Tombol Utama */}
              <div className="pt-1">
                <Link
                  to="/lapor"
                  className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-xl bg-[#077A57] px-8 text-[16px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-[#065F46]"
                >
                  <span>Buat Laporan</span>
                  <ArrowRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>

              {/* Akses Cepat Lacak Laporan */}
              <div className="max-w-lg border-t border-[#E8EDF3] pt-6">
                <p className="mb-2.5 text-[14px] font-semibold text-[#334155]">
                  Sudah pernah melapor? Cek perkembangan laporan Anda:
                </p>
                <search aria-label="Lacak laporan cepat">
                  <form onSubmit={handleTrack} className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B687A]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={quickCode}
                        onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                        placeholder="Masukkan kode tiket (contoh: PST-PJU20491)"
                        aria-label="Masukkan kode tiket laporan"
                        className="min-h-[48px] w-full rounded-xl border border-[#CDD5E0] bg-white pr-4 pl-10 font-mono text-[15px] text-[#112B44] uppercase placeholder:font-sans placeholder:text-[#64748B] placeholder:normal-case focus:border-[#077A57] focus:outline-none"
                      />
                    </div>
                    <Button type="submit" variant="primary" size="lg" className="shrink-0">
                      Lacak Laporan
                    </Button>
                  </form>
                </search>
              </div>
            </div>

            {/* Kolom Kanan — 1 Contoh Bukti Sebelum & Sesudah yang Bersih */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white p-4 shadow-xs sm:p-5">
                {heroCase ? (
                  <BeforeAfterSlider
                    photos={heroCase.photos}
                    currentCycle={heroCase.currentCycle}
                    geotagToleranceMeters={heroCase.geotagToleranceMeters}
                  />
                ) : (
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                  <div>
                    <p className="text-[16px] font-bold text-[#112B44]">
                      Perbaikan Lampu Jalan — Sidanegara
                    </p>
                    <p className="text-[14px] text-[#5B687A]">
                      Geser garis untuk melihat foto sebelum dan sesudah perbaikan
                    </p>
                  </div>
                  {heroCase && (
                    <Link
                      to={`/tiket/${heroCase.ticketCode}`}
                      className="inline-flex min-h-[44px] items-center px-2 text-[14px] font-bold text-[#077A57] no-underline hover:underline"
                    >
                      Lihat bukti &rarr;
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CARA KERJA PASTARA — 3 Langkah Sederhana */}
      <section className="border-b border-[#DCE3EC] bg-[#F4F7FA] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-[28px] font-extrabold tracking-tight text-[#112B44] sm:text-[34px]">
              Cara Kerja PASTARA
            </h2>
            <p className="mt-3 text-[16px] text-[#425466]">
              Tiga langkah sederhana dari laporan masuk sampai masalah benar-benar beres di lapangan.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {THREE_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <article
                  key={step.number}
                  className="rounded-2xl border border-[#DCE3EC] bg-white p-8"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F7F1] text-[#077A57]">
                      <Icon className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[15px] font-bold text-[#94A3B8]">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="mt-6 text-[20px] font-bold text-[#112B44]">{step.title}</h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-[#425466]">
                    {step.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. RINGKASAN KINERJA LAYANAN — Mudah Dipahami Warga */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#DCE3EC] bg-[#F4F7FA] p-8 sm:p-12">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <h2 className="font-display text-[26px] font-extrabold tracking-tight text-[#112B44] sm:text-[32px]">
                  Kinerja Layanan Publik Cilacap
                </h2>
                <p className="text-[16px] leading-relaxed text-[#425466]">
                  Semua laporan yang masuk dicatat secara terbuka. Laporan yang masih menunggu
                  anggaran tahun depan tidak dicampur dengan laporan yang sudah selesai diperbaiki.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/rapor-opd"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#112B44] px-5 text-[15px] font-bold text-white no-underline transition-colors hover:bg-[#1A3D5F]"
                  >
                    <span>Lihat Rapor Lengkap Dinas</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/peta"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#CDD5E0] bg-white px-5 text-[15px] font-semibold text-[#112B44] no-underline transition-colors hover:border-[#112B44]"
                  >
                    <MapPin className="h-4 w-4 text-[#077A57]" strokeWidth={1.85} aria-hidden="true" />
                    <span>Buka Peta Laporan</span>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                {portalQuery.isLoading || !stats ? (
                  <>
                    <Skeleton className="h-44 w-full rounded-2xl" />
                    <Skeleton className="h-44 w-full rounded-2xl" />
                  </>
                ) : (
                  <>
                    <div className="flex flex-col justify-center rounded-2xl border border-[#DCE3EC] bg-white p-6">
                      <ComplianceGauge
                        value={avgScore}
                        label="Rata-Rata Skor Layanan"
                        sublabel="Nilai gabungan ketepatan waktu dan penyelesaian dinas di Cilacap."
                        tone="emerald"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <div className="flex items-center justify-between rounded-xl border border-[#DCE3EC] bg-white px-5 py-4">
                        <span className="text-[15px] font-medium text-[#425466]">
                          Sudah Selesai
                        </span>
                        <span className="font-mono text-[26px] font-extrabold text-[#077A57] tabular-nums">
                          {stats.verifiedPhysical}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-[#DCE3EC] bg-white px-5 py-4">
                        <span className="text-[15px] font-medium text-[#425466]">
                          Sedang Ditangani
                        </span>
                        <span className="font-mono text-[26px] font-extrabold text-[#112B44] tabular-nums">
                          {activeCount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-[#DCE3EC] bg-white px-5 py-4">
                        <span className="text-[15px] font-medium text-[#425466]">
                          Masuk Anggaran
                        </span>
                        <span className="font-mono text-[26px] font-extrabold text-[#1E40AF] tabular-nums">
                          {stats.budgetScheduled}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
