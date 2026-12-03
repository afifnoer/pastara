import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import {
  CilacapTopoPattern,
  ClosingCtaOrnament,
  FieldProofBandOrnament,
  ProcessBandOrnament,
} from '@/components/brand/CilacapTopoPattern';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { MiniStatusMap } from '@/components/map/MiniStatusMap';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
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
  const [heroCaseKey, setHeroCaseKey] = useState<'pju' | 'drain'>('pju');

  const portalQuery = useQuery({
    queryKey: ['public-portal'],
    queryFn: () => pastaraService.getPublicPortalData(),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const stats = portalQuery.data?.stats;
  const reports = useMemo(() => portalQuery.data?.reports ?? [], [portalQuery.data?.reports]);
  const scorecards = useMemo(() => portalQuery.data?.scorecards ?? [], [portalQuery.data?.scorecards]);
  const units = masterQuery.data?.units ?? [];
  const districts = masterQuery.data?.districts ?? [];

  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? 'Dinas Terkait';
  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? 'Cilacap';

  const avgScore = useMemo(() => {
    const scored = scorecards.filter((s) => s.complianceScore !== null);
    if (scored.length === 0) return 0;
    return Math.round(
      scored.reduce((acc, s) => acc + (s.complianceScore ?? 0), 0) / scored.length,
    );
  }, [scorecards]);

  const pjuCase = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-PJU20491') ?? reports[0] ?? null,
    [reports],
  );
  const drainCase = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-DRN44821') ?? null,
    [reports],
  );
  const apbdCase = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-SD851313') ?? null,
    [reports],
  );
  const completedCase = useMemo(
    () =>
      reports.find((r) => r.status === 'VERIFIED_CLOSED' && r.photos.some((p) => p.type === 'AFTER')) ??
      pjuCase,
    [reports, pjuCase],
  );

  const activeHeroCase = heroCaseKey === 'drain' && drainCase ? drainCase : pjuCase;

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
      {/* Band 1: Pure White Hero with Cilacap Cartographic Backdrop (1 core message, 1 primary button, tracker, 2-case live photo proof) */}
      <section className="relative overflow-hidden border-b border-[#DCE3EC] bg-white">
        <CilacapTopoPattern surface="light" className="absolute inset-0 h-full w-full" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-6 lg:col-span-5">
              <div className="inline-flex items-center gap-2.5">
                <span className="h-4 w-1 shrink-0 rounded-full bg-[#077A57]" aria-hidden="true" />
                <p className="text-[13px] font-bold tracking-[0.05em] text-[#077A57] uppercase">
                  Layanan Pengaduan Resmi · Kabupaten Cilacap
                </p>
              </div>

              <h1 className="fluid-hero-title font-display font-extrabold text-[#112B44]">
                Laporkan masalah di sekitar Anda,{' '}
                <span className="text-[#077A57] underline decoration-[#0D986E]/35 decoration-[3px] underline-offset-[6px]">
                  pantau sampai tuntas.
                </span>
              </h1>

              <p className="max-w-[46ch] text-[16px] leading-[1.68] text-[#425466]">
                Sampaikan keluhan jalan rusak, lampu jalan padam, atau saluran tersumbat. Anda
                memantau prosesnya secara terbuka dan{' '}
                <strong className="font-semibold text-[#112B44]">mengonfirmasi sendiri</strong> saat
                perbaikan selesai.
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-1">
                <Link
                  to="/lapor"
                  className="inline-flex min-h-[52px] items-center justify-center rounded-lg bg-[#077A57] px-8 text-[16px] font-bold text-white no-underline shadow-[0_8px_20px_-8px_rgba(7,122,87,0.5)] transition-colors hover:bg-[#065F46]"
                >
                  Buat Laporan
                </Link>
                <span className="text-[13px] font-medium text-[#5B687A]">
                  Gratis · Pantau langsung lewat kode tiket
                </span>
              </div>

              <div className="mt-1 border-t border-[#DCE3EC] pt-6">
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
                        placeholder="Contoh: PST-PJU20491"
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

            <div className="relative lg:col-span-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 -right-2.5 hidden h-24 w-24 rounded-tr-2xl border-t-2 border-r-2 border-[#0D986E]/35 sm:block"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2.5 -left-2.5 hidden h-20 w-20 rounded-bl-2xl border-b-2 border-l-2 border-[#112B44]/15 sm:block"
              />
              <div className="relative rounded-xl border border-[#DCE3EC] bg-white/95 p-4 shadow-[0_20px_50px_-24px_rgba(17,43,68,0.18)] backdrop-blur-[2px] sm:p-5">
                {activeHeroCase ? (
                  <BeforeAfterSlider
                    key={activeHeroCase.id}
                    photos={activeHeroCase.photos}
                    currentCycle={activeHeroCase.currentCycle}
                    geotagToleranceMeters={activeHeroCase.geotagToleranceMeters}
                    priority
                  />
                ) : (
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                )}

                <div className="mt-4 space-y-2.5 border-t border-[#DCE3EC] pt-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="m-0 min-w-0 text-[16px] font-bold text-[#112B44]">
                      {heroCaseKey === 'drain'
                        ? 'Drainase Pasar Sidareja'
                        : 'Perbaikan Lampu Jalan di Sidanegara'}
                    </p>

                    <div
                      role="group"
                      aria-label="Pilih contoh bukti lapangan"
                      className="inline-flex shrink-0 rounded-lg border border-[#DCE3EC] bg-white p-1"
                    >
                      <button
                        type="button"
                        aria-pressed={heroCaseKey === 'pju'}
                        onClick={() => setHeroCaseKey('pju')}
                        className={
                          heroCaseKey === 'pju'
                            ? 'min-h-[44px] rounded-md bg-[#112B44] px-3.5 text-[13px] font-semibold text-white'
                            : 'min-h-[44px] rounded-md bg-transparent px-3.5 text-[13px] font-semibold text-[#425466] hover:text-[#112B44]'
                        }
                      >
                        Lampu Jalan
                      </button>
                      <button
                        type="button"
                        aria-pressed={heroCaseKey === 'drain'}
                        onClick={() => setHeroCaseKey('drain')}
                        className={
                          heroCaseKey === 'drain'
                            ? 'min-h-[44px] rounded-md bg-[#112B44] px-3.5 text-[13px] font-semibold text-white'
                            : 'min-h-[44px] rounded-md bg-transparent px-3.5 text-[13px] font-semibold text-[#425466] hover:text-[#112B44]'
                        }
                      >
                        Drainase
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="m-0 text-[14px] text-[#425466]">
                      Geser garis untuk membandingkan foto sebelum dan sesudah.
                    </p>
                    {activeHeroCase && (
                      <Link
                        to={`/tiket/${activeHeroCase.ticketCode}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center text-[14px] font-bold text-[#077A57] no-underline hover:underline"
                      >
                        Lihat detail bukti
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Cool Mist Asymmetric Editorial Process Ledger */}
      <section className="relative overflow-hidden border-b border-[#DCE3EC] bg-[#F4F7FA] py-14 sm:py-20">
        <ProcessBandOrnament className="absolute inset-0 h-full w-full" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <div className="inline-flex items-center gap-2.5">
                <span className="h-4 w-1 shrink-0 rounded-full bg-[#077A57]" aria-hidden="true" />
                <p className="text-[12.5px] font-bold tracking-[0.06em] text-[#077A57] uppercase">
                  Alur Penanganan
                </p>
              </div>
              <h2 className="fluid-section-title font-display font-extrabold text-[#112B44]">
                Cara Kerja <span className="text-[#077A57]">PASTARA</span>
              </h2>
              <p className="text-[16px] leading-[1.68] text-[#425466]">
                Tiga tahap yang memastikan laporan warga tidak berhenti di meja administrasi.
                Keputusan akhir penyelesaian tetap berada di tangan pelapor.
              </p>
            </div>

            <ol className="list-none divide-y divide-[#DCE3EC] overflow-hidden rounded-xl border border-[#DCE3EC] bg-white/95 p-0 shadow-[0_14px_36px_-22px_rgba(17,43,68,0.16)] backdrop-blur-[2px] lg:col-span-7">
              {PROCESS_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="grid grid-cols-1 gap-3 px-6 py-6 sm:grid-cols-12 sm:items-start sm:gap-4 sm:px-8"
                >
                  <div className="sm:col-span-2">
                    <span className="inline-flex h-8 w-10 items-center justify-center rounded-lg bg-[#ECFDF5] font-mono text-[14px] font-bold text-[#077A57] ring-1 ring-[#077A57]/20">
                      {item.step}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5 sm:col-span-10">
                    <h3 className="text-[19px] font-bold text-[#112B44]">{item.title}</h3>
                    <p className="text-[15px] leading-relaxed text-[#425466]">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Band 3: Pure White Asymmetric Real-Field Cases Spotlight (real Cilacap dataset proof) */}
      <section className="relative overflow-hidden border-b border-[#DCE3EC] bg-white py-14 sm:py-20">
        <FieldProofBandOrnament className="absolute inset-0 h-full w-full" />
        <div className="relative z-10 mx-auto max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex max-w-2xl flex-col gap-2.5">
              <div className="inline-flex items-center gap-2.5">
                <span className="h-4 w-1 shrink-0 rounded-full bg-[#077A57]" aria-hidden="true" />
                <p className="text-[12.5px] font-bold tracking-[0.06em] text-[#077A57] uppercase">
                  Transparansi Lapangan
                </p>
              </div>
              <h2 className="fluid-section-title font-display font-extrabold text-[#112B44]">
                Bukti Penanganan Nyata di <span className="text-[#077A57]">Cilacap</span>
              </h2>
              <p className="text-[16px] leading-[1.68] text-[#425466]">
                Setiap laporan dicatat sesuai kenyataan di lapangan: yang sudah beres tampil dengan
                foto hasil, sementara perbaikan besar yang masuk anggaran tahun depan ditampilkan
                terpisah secara jujur.
              </p>
            </div>
            <Link
              to="/peta"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#7B8FA6] bg-white/95 px-5 text-[15px] font-semibold text-[#112B44] no-underline shadow-2xs transition-colors hover:border-[#112B44] hover:bg-[#F4F7FA]"
            >
              Jelajahi Semua Laporan
            </Link>
          </div>

          {portalQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Skeleton className="h-80 w-full lg:col-span-7" />
              <Skeleton className="h-80 w-full lg:col-span-5" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {completedCase && (
                <article className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] shadow-[0_16px_40px_-24px_rgba(17,43,68,0.16)] lg:col-span-7">
                  <img
                    src={
                      completedCase.photos.find((p) => p.type === 'AFTER')?.url ??
                      '/images/pju-after.jpg'
                    }
                    alt={completedCase.title}
                    width={720}
                    height={400}
                    loading="lazy"
                    className="block aspect-[16/9] w-full object-cover"
                  />
                  <div className="flex flex-col gap-3 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusIndicator status={completedCase.status} compact />
                      <span className="font-mono text-[13px] font-bold text-[#5B687A] tabular-nums">
                        {completedCase.ticketCode}
                      </span>
                    </div>
                    <h3 className="text-[20px] font-bold leading-snug text-[#112B44]">
                      {completedCase.title}
                    </h3>
                    <p className="flex items-center gap-1.5 text-[14px] text-[#425466]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#077A57]" aria-hidden="true" />
                      <span>
                        Kec. {districtName(completedCase.districtId)}, {unitName(completedCase.opdUnitId)}
                      </span>
                    </p>
                    <div className="pt-1">
                      <Link
                        to={`/tiket/${completedCase.ticketCode}`}
                        className="inline-flex min-h-[44px] items-center text-[15px] font-bold text-[#077A57] no-underline hover:underline"
                      >
                        Lihat foto sebelum dan sesudah
                      </Link>
                    </div>
                  </div>
                </article>
              )}

              <div className="flex flex-col divide-y divide-[#DCE3EC] border-y border-[#DCE3EC] lg:col-span-5">
                {[apbdCase, drainCase].filter(Boolean).map((item) => {
                  const rep = item!;
                  const thumb =
                    rep.photos.find((p) => p.type === 'BEFORE')?.url ?? '/images/road-sadabumi.jpg';
                  return (
                    <article key={rep.id} className="flex flex-1 flex-col justify-between gap-4 py-6">
                      <div className="flex items-start gap-4">
                        <img
                          src={thumb}
                          alt={rep.title}
                          width={120}
                          height={96}
                          loading="lazy"
                          className="block h-24 w-28 shrink-0 rounded-lg border border-[#DCE3EC] object-cover"
                        />
                        <div className="flex min-w-0 flex-col gap-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <StatusIndicator status={rep.status} compact />
                            <span className="font-mono text-[12px] font-bold text-[#5B687A] tabular-nums">
                              {rep.ticketCode}
                            </span>
                          </div>
                          <h3 className="line-clamp-2 text-[17px] font-bold leading-snug text-[#112B44]">
                            {rep.title}
                          </h3>
                          <p className="text-[14px] text-[#425466]">
                            Kec. {districtName(rep.districtId)}, {unitName(rep.opdUnitId)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] text-[#5B687A]">
                          {rep.status === 'BUDGET_SCHEDULED'
                            ? 'Proyek berat masuk jadwal anggaran tahun depan.'
                            : 'Warga menolak hasil awal dan diperiksa Inspektorat.'}
                        </span>
                        <Link
                          to={`/tiket/${rep.ticketCode}`}
                          className="inline-flex min-h-[44px] shrink-0 items-center text-[14px] font-bold text-[#112B44] no-underline hover:text-[#077A57] hover:underline"
                        >
                          Detail
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Band 4: Civic Deep Navy Accountability Summary + Live Interactive Mini Map */}
      <section className="relative overflow-hidden bg-[#112B44] py-14 text-white sm:py-20">
        <CilacapTopoPattern surface="dark" className="absolute inset-0 h-full w-full" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-6 lg:col-span-5">
              <div className="flex flex-col gap-3">
                <div className="inline-flex items-center gap-2.5">
                  <span className="h-4 w-1 shrink-0 rounded-full bg-[#34D399]" aria-hidden="true" />
                  <p className="text-[12.5px] font-bold tracking-[0.06em] text-[#34D399] uppercase">
                    Ringkasan Terbuka
                  </p>
                </div>
                <h2 className="fluid-section-title font-display font-extrabold text-white">
                  Kinerja Layanan Publik <span className="text-[#34D399]">Cilacap</span>
                </h2>
                <p className="text-[16px] leading-[1.68] text-[#D6E4F0]">
                  Ringkasan terbuka dari seluruh laporan warga yang masuk di 24 kecamatan Kabupaten
                  Cilacap.
                </p>
              </div>

              {portalQuery.isLoading || !stats ? (
                <Skeleton className="h-44 w-full bg-white/10" />
              ) : (
                <div className="space-y-5 rounded-xl border border-white/15 bg-white/5 p-6">
                  <ComplianceGauge
                    value={avgScore}
                    label="Rata-Rata Skor Layanan"
                    sublabel="Gabungan ketepatan waktu dan penyelesaian dinas aktif di Cilacap."
                    surface="dark"
                  />

                  <dl className="m-0 grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 pt-4 text-center tabular-nums">
                    <div className="px-2">
                      <dd className="m-0 font-mono text-[26px] font-extrabold text-[#34D399]">
                        {stats.verifiedPhysical}
                      </dd>
                      <dt className="mt-1 text-[13px] text-[#D6E4F0]">Sudah Selesai</dt>
                    </div>
                    <div className="px-2">
                      <dd className="m-0 font-mono text-[26px] font-extrabold text-white">
                        {activeCount}
                      </dd>
                      <dt className="mt-1 text-[13px] text-[#D6E4F0]">Ditangani</dt>
                    </div>
                    <div className="px-2">
                      <dd className="m-0 font-mono text-[26px] font-extrabold text-[#93C5FD]">
                        {stats.budgetScheduled}
                      </dd>
                      <dt className="mt-1 text-[13px] text-[#D6E4F0]">Anggaran</dt>
                    </div>
                  </dl>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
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
                  Buka Peta Penuh
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <MiniStatusMap
                reports={reports}
                title="Sebaran Titik Laporan di Kabupaten Cilacap"
                subtitle="Klik titik warna untuk membuka rincian laporan dan foto kondisi di lapangan."
                mapHeightClass="h-[280px] sm:h-[320px] lg:h-[350px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Band 5: Crisp Framed Closing Call to Action with Cartographic Backdrop */}
      <section className="border-t border-[#DCE3EC] bg-[#F4F7FA] py-12 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-[#DCE3EC] border-l-4 border-l-[#077A57] bg-white px-6 py-8 shadow-[0_18px_44px_-24px_rgba(17,43,68,0.16)] sm:px-10 sm:py-10">
            <ClosingCtaOrnament className="absolute inset-0 h-full w-full" />
            <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="flex max-w-2xl flex-col gap-2">
                <h2 className="font-display text-[22px] font-extrabold text-[#112B44] sm:text-[26px]">
                  Menemukan fasilitas umum yang rusak di sekitar Anda?
                </h2>
                <p className="text-[16px] text-[#425466]">
                  Kirim foto dan tandai lokasi dalam hitungan menit, lalu pantau sampai benar-benar
                  selesai diperbaiki.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link
                  to="/lapor"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#077A57] px-6 text-[15px] font-bold text-white no-underline shadow-[0_8px_20px_-8px_rgba(7,122,87,0.45)] transition-colors hover:bg-[#065F46]"
                >
                  Buat Laporan
                </Link>
                <Link
                  to="/lacak"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-[#7B8FA6] bg-white/95 px-6 text-[15px] font-semibold text-[#112B44] no-underline transition-colors hover:border-[#112B44]"
                >
                  Lacak Laporan
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
