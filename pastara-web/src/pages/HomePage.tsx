import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { pastaraService } from '@/services/pastaraService';

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Laporkan',
    body: 'Kirim foto kondisi di lapangan dan tandai lokasinya di peta. Laporan langsung diteruskan ke dinas atau kelurahan yang berwenang.',
  },
  {
    step: '02',
    title: 'Ditangani',
    body: 'Petugas turun memperbaiki masalah sesuai target waktu dan mengunggah foto hasil perbaikan dari titik lokasi yang sama.',
  },
  {
    step: '03',
    title: 'Konfirmasi Warga',
    body: 'Laporan baru ditutup setelah Anda memeriksa hasilnya. Jika pekerjaan belum beres, Anda dapat menolaknya untuk diperiksa ulang.',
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
      {/* Band 1: Pure White Hero (1 headline, 1 primary button, inline tracker, live photo proof) */}
      <section className="border-b border-[#DCE3EC] bg-white">
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-6 lg:col-span-6">
              <p className="m-0 text-[15px] font-bold text-[#077A57]">
                Layanan Pengaduan Resmi Kabupaten Cilacap
              </p>

              <h1 className="fluid-hero-title m-0 font-display font-extrabold text-[#112B44]">
                Laporkan masalah di sekitar Anda, pastikan benar-benar selesai.
              </h1>

              <p className="m-0 max-w-xl text-[17px] leading-relaxed text-[#425466]">
                Sampaikan keluhan jalan rusak, lampu jalan padam, atau saluran tersumbat. Anda
                dapat memantau pengerjaan dan mengonfirmasi sendiri saat perbaikan selesai.
              </p>

              <div className="pt-1">
                <Link
                  to="/lapor"
                  className="inline-flex min-h-[52px] items-center justify-center rounded-lg bg-[#077A57] px-8 text-[16px] font-bold text-white no-underline transition-colors hover:bg-[#065F46]"
                >
                  Buat Laporan
                </Link>
              </div>

              <div className="max-w-lg border-t border-[#DCE3EC] pt-6">
                <label
                  htmlFor="home-track-input"
                  className="mb-2.5 block text-[14px] font-semibold text-[#112B44]"
                >
                  Sudah melapor? Lacak perkembangan tiket Anda:
                </label>
                <div role="search" aria-label="Lacak laporan cepat">
                  <form onSubmit={handleTrack} className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#425466]"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                      <input
                        id="home-track-input"
                        type="search"
                        value={quickCode}
                        onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                        placeholder="Kode tiket (contoh: PST-PJU20491)"
                        className="min-h-[48px] w-full rounded-lg border border-[#7B8FA6] bg-white pr-4 pl-10 font-mono text-[15px] text-[#112B44] uppercase placeholder:font-sans placeholder:text-[#5B687A] placeholder:normal-case focus:border-[#112B44] focus:outline-none"
                      />
                    </div>
                    <Button type="submit" variant="primary" size="lg" className="shrink-0">
                      Lacak Laporan
                    </Button>
                  </form>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4 sm:p-5">
                {heroCase ? (
                  <BeforeAfterSlider
                    photos={heroCase.photos}
                    currentCycle={heroCase.currentCycle}
                    geotagToleranceMeters={heroCase.geotagToleranceMeters}
                    priority
                  />
                ) : (
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3EC] pt-3.5">
                  <div>
                    <p className="m-0 text-[16px] font-bold text-[#112B44]">
                      Perbaikan Lampu Jalan di Sidanegara
                    </p>
                    <p className="m-0 mt-0.5 text-[14px] text-[#425466]">
                      Geser garis untuk membandingkan foto sebelum dan sesudah perbaikan.
                    </p>
                  </div>
                  {heroCase && (
                    <Link
                      to={`/tiket/${heroCase.ticketCode}`}
                      className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-[15px] font-bold text-[#077A57] no-underline hover:underline"
                    >
                      Lihat bukti
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Asymmetric Editorial Process Ledger (avoids 3 copy-paste icon cards per R-05/R-14) */}
      <section className="border-b border-[#DCE3EC] bg-[#F4F7FA] py-14 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-4 lg:col-span-5">
              <h2 className="fluid-section-title m-0 font-display font-extrabold text-[#112B44]">
                Cara Kerja PASTARA
              </h2>
              <p className="m-0 text-[16px] leading-relaxed text-[#425466]">
                Tiga tahap yang menjaga agar laporan warga tidak berhenti di meja administrasi.
                Keputusan akhir penyelesaian tetap berada di tangan pelapor.
              </p>
            </div>

            <ol className="m-0 list-none divide-y divide-[#DCE3EC] border-y border-[#DCE3EC] bg-white p-0 lg:col-span-7">
              {PROCESS_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="grid grid-cols-1 gap-2 px-6 py-6 sm:grid-cols-12 sm:gap-4 sm:px-8"
                >
                  <div className="font-mono text-[15px] font-bold text-[#077A57] sm:col-span-2">
                    {item.step}
                  </div>
                  <div className="space-y-1.5 sm:col-span-10">
                    <h3 className="m-0 text-[19px] font-bold text-[#112B44]">{item.title}</h3>
                    <p className="m-0 text-[15px] leading-relaxed text-[#425466]">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Band 3: High-Contrast Deep Navy Accountability Band (RHYTHM 3 contrast + real dataset metrics) */}
      <section className="bg-[#112B44] py-14 text-white sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-5 lg:col-span-5">
              <h2 className="fluid-section-title m-0 font-display font-extrabold text-white">
                Kinerja Layanan Publik Cilacap
              </h2>
              <p className="m-0 text-[16px] leading-relaxed text-[#D6E4F0]">
                Angka di samping dihitung langsung dari data laporan warga. Laporan yang masih
                menunggu anggaran tahun depan dipisahkan dari laporan yang sudah selesai diperbaiki.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/rapor-opd"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#077A57] px-6 text-[15px] font-bold text-white no-underline transition-colors hover:bg-[#065F46]"
                >
                  Lihat Rapor Lengkap Dinas
                </Link>
                <Link
                  to="/peta"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/35 bg-transparent px-6 text-[15px] font-semibold text-white no-underline transition-colors hover:bg-white/10"
                >
                  Buka Peta Laporan
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              {portalQuery.isLoading || !stats ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Skeleton className="h-44 w-full bg-white/10" />
                  <Skeleton className="h-44 w-full bg-white/10" />
                </div>
              ) : portalQuery.isError ? (
                <div className="rounded-xl border border-white/25 p-6 text-[15px] text-[#D6E4F0]">
                  Gagal memuat ringkasan data layanan. Muat ulang halaman untuk mencoba lagi.
                </div>
              ) : (
                <div className="grid grid-cols-1 items-center gap-6 rounded-xl border border-white/15 bg-white/5 p-6 sm:grid-cols-12 sm:p-8">
                  <div className="sm:col-span-7">
                    <ComplianceGauge
                      value={avgScore}
                      label="Rata-Rata Skor Layanan"
                      sublabel="Nilai gabungan ketepatan waktu dan penyelesaian dari seluruh dinas aktif di Cilacap."
                      surface="dark"
                    />
                  </div>

                  <dl className="m-0 divide-y divide-white/15 border-t border-white/15 pt-4 sm:col-span-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                    <div className="flex items-baseline justify-between py-3 first:pt-0">
                      <dt className="text-[15px] text-[#D6E4F0]">Sudah Selesai</dt>
                      <dd className="m-0 font-mono text-[26px] font-extrabold text-[#34D399] tabular-nums">
                        {stats.verifiedPhysical}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between py-3">
                      <dt className="text-[15px] text-[#D6E4F0]">Sedang Ditangani</dt>
                      <dd className="m-0 font-mono text-[26px] font-extrabold text-white tabular-nums">
                        {activeCount}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between py-3 last:pb-0">
                      <dt className="text-[15px] text-[#D6E4F0]">Masuk Anggaran</dt>
                      <dd className="m-0 font-mono text-[26px] font-extrabold text-[#93C5FD] tabular-nums">
                        {stats.budgetScheduled}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
