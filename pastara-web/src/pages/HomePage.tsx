import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Camera, CheckCircle2, MapPin, Search, Wrench } from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { Button } from '@/components/ui/Button';
import { CountUpNumber } from '@/components/ui/CountUpNumber';
import { Skeleton } from '@/components/ui/Input';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { useAuth } from '@/context/AuthContext';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { cn } from '@/lib/cn';

const MECHANISM_STEPS = [
  {
    num: '01',
    title: 'Laporkan',
    description: 'Kirim foto dan titik lokasi masalah fasilitas publik di sekitar Anda.',
    icon: Camera,
  },
  {
    num: '02',
    title: 'Ditangani',
    description: 'Dinas terkait menindaklanjuti laporan dan mengunggah foto bukti perbaikan.',
    icon: Wrench,
  },
  {
    num: '03',
    title: 'Konfirmasi Warga',
    description: 'Anda memeriksa hasil perbaikan dan menyetujui jika benar-benar tuntas.',
    icon: CheckCircle2,
  },
] as const;

function getScoreGrade(score: number): {
  label: string;
  tone: 'emerald' | 'navy' | 'amber';
  badgeClass: string;
} {
  if (score >= 85) {
    return {
      label: 'Sangat Baik',
      tone: 'emerald',
      badgeClass: 'border-[#0D986E]/30 bg-[#ECFDF5] text-[#077A57]',
    };
  }
  if (score >= 70) {
    return {
      label: 'Baik',
      tone: 'emerald',
      badgeClass: 'border-[#0D986E]/30 bg-[#ECFDF5] text-[#077A57]',
    };
  }
  if (score >= 55) {
    return {
      label: 'Cukup',
      tone: 'navy',
      badgeClass: 'border-[#DDE5EE] bg-[#F4F7FA] text-[#112B44]',
    };
  }
  return {
    label: 'Perlu Perhatian',
    tone: 'amber',
    badgeClass: 'border-[#F59E0B]/40 bg-[#FFFBEB] text-[#92400E]',
  };
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [quickCode, setQuickCode] = useState('');

  const portalQuery = useQuery({
    queryKey: ['public-portal'],
    queryFn: () => pastaraService.getPublicPortalData(),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const reports = useMemo(() => portalQuery.data?.reports ?? [], [portalQuery.data?.reports]);
  const stats = portalQuery.data?.stats;
  const scorecards = useMemo(() => portalQuery.data?.scorecards ?? [], [portalQuery.data?.scorecards]);
  const districts = useMemo(() => masterQuery.data?.districts ?? [], [masterQuery.data?.districts]);

  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? 'Cilacap';

  const avgComplianceScore = useMemo(() => {
    if (stats?.avgComplianceScore !== undefined && stats?.avgComplianceScore !== null) {
      return Math.round(stats.avgComplianceScore);
    }
    const valid = scorecards.filter((s) => s.complianceScore !== null);
    if (valid.length === 0) return null;
    const sum = valid.reduce((acc, s) => acc + (s.complianceScore ?? 0), 0);
    return Math.round(sum / valid.length);
  }, [stats?.avgComplianceScore, scorecards]);

  const scoreGrade = getScoreGrade(avgComplianceScore ?? 0);

  const heroProofReport = useMemo(() => {
    const preferred =
      reports.find((r) => r.ticketCode === 'PST-PJU20491') ??
      reports.find((r) => r.ticketCode === 'PST-ESCROW01');
    if (preferred) return preferred;
    return (
      reports.find(
        (r) =>
          r.hasBeforeAfterPhotos ||
          (r.photos.some((p) => p.type === 'BEFORE') && r.photos.some((p) => p.type === 'AFTER')),
      ) ??
      reports[0] ??
      null
    );
  }, [reports]);

  const recentReports = useMemo(() => {
    return [...reports]
      .filter((r) => r.status !== 'REJECTED')
      .sort((a, b) => {
        const aHasPhoto = a.photos.length > 0 ? 1 : 0;
        const bHasPhoto = b.photos.length > 0 ? 1 : 0;
        if (aHasPhoto !== bHasPhoto) return bHasPhoto - aHasPhoto;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 3);
  }, [reports]);

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickCode.trim().toUpperCase();
    if (!cleaned) {
      navigate('/lacak');
      return;
    }
    const found = reports.find((r) => r.ticketCode.toUpperCase() === cleaned);
    if (found) {
      navigate(`/tiket/${found.ticketCode}`);
    } else {
      navigate(`/lacak?code=${encodeURIComponent(cleaned)}`);
    }
  };

  return (
    <div className="bg-white text-[#112B44]">
      {/* 1. FOCUSED 2-COLUMN HERO (LEFT: CORE MESSAGE & ACTIONS · RIGHT: CLEAN BEFORE-AFTER VISUAL) */}
      <section className="daylight-hero-tint relative overflow-clip border-b border-[#DDE5EE]">
        <CilacapTopoPattern className="absolute inset-0 h-full w-full opacity-80" />

        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Core Message, Single Primary CTA, and Quick-Track Access */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="space-y-6 lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#0D986E]/30 bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-bold text-[#077A57]">
                <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
                  <span className="live-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#0D986E]" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0D986E]" />
                </span>
                <span>Portal Layanan Publik · Kabupaten Cilacap</span>
              </div>

              <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.035em] text-[#112B44] sm:text-5xl lg:text-[50px]">
                Laporan Warga{' '}
                <span className="text-[#077A57]">Tidak Pernah</span>{' '}
                Ditutup Sepihak.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#425466] sm:text-[17px]">
                Laporkan masalah fasilitas publik di sekitar Anda. Laporan hanya ditutup setelah
                perbaikan terbukti dan Anda menyetujuinya.
              </p>

              {/* Single Primary CTA */}
              <div className="pt-1">
                <Button
                  size="lg"
                  variant="primary"
                  className="px-7"
                  onClick={() => navigate(user?.role === 'WARGA' ? '/lapor' : '/masuk')}
                >
                  <span>Buat Laporan</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                </Button>
              </div>

              {/* Clean Integrated Quick-Track Access */}
              <div className="max-w-lg space-y-2.5 pt-1">
                <search>
                  <form
                    onSubmit={handleQuickTrack}
                    aria-label="Lacak laporan dengan kode tiket"
                    className="flex flex-col gap-2 rounded-xl border border-[#CDD5E0] bg-white p-1.5 shadow-[0_2px_10px_rgba(17,43,68,0.06)] sm:flex-row sm:items-center"
                  >
                    <label htmlFor="hero-quick-track" className="visually-hidden">
                      Masukkan kode tiket untuk melacak laporan
                    </label>
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <input
                        id="hero-quick-track"
                        name="ticketCode"
                        type="search"
                        value={quickCode}
                        onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder={
                          isLiveApiMode()
                            ? 'Masukkan kode tiket (mis. PST-ESCROW01)'
                            : 'Masukkan kode tiket (mis. PST-PJU20491)'
                        }
                        className="min-h-[42px] w-full rounded-lg bg-transparent py-2 pr-3 pl-9 font-mono text-sm text-[#112B44] placeholder:font-sans placeholder:text-[#64748B] focus:outline-none"
                      />
                    </div>
                    <Button type="submit" size="sm" variant="subtle" className="sm:shrink-0">
                      Lacak Laporan
                    </Button>
                  </form>
                </search>

                <p className="text-xs text-[#64748B]">
                  Punya laporan rahasia?{' '}
                  <Link
                    to="/lacak"
                    className="font-semibold text-[#077A57] hover:text-[#066346] hover:underline no-underline"
                  >
                    Lacak dengan token
                  </Link>
                </p>
              </div>
            </motion.div>

            {/* Right Column: Clean Interactive Before-After Proof Visual */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06, ease: 'easeOut' }}
              className="lg:col-span-6"
            >
              <div className="daylight-card rounded-2xl p-3 sm:p-4 space-y-3">
                {heroProofReport ? (
                  <>
                    <BeforeAfterSlider
                      photos={heroProofReport.photos}
                      currentCycle={heroProofReport.currentCycle}
                      geotagToleranceMeters={heroProofReport.geotagToleranceMeters}
                      defaultPosition={48}
                      priority
                      minimal
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[#425466]">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0 text-[#077A57]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {heroProofReport.title} · Kec. {districtName(heroProofReport.districtId)}
                        </span>
                      </span>
                      <Link
                        to={`/tiket/${heroProofReport.ticketCode}`}
                        className="inline-flex shrink-0 items-center gap-1 font-bold text-[#077A57] hover:text-[#066346] hover:underline no-underline"
                      >
                        <span>Lihat detail</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                      </Link>
                    </div>
                  </>
                ) : (
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. SIMPLIFIED 3-STEP MECHANISM: LAPORKAN -> DITANGANI -> KONFIRMASI WARGA */}
      <section className="border-b border-[#DDE5EE] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center space-y-2">
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
              Cara Kerja PASTARA
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#112B44] sm:text-3xl">
              Tiga Langkah Sederhana Sampai Tuntas
            </h2>
          </div>

          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
            {MECHANISM_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isLast = index === MECHANISM_STEPS.length - 1;
              return (
                <li key={step.num} className="relative flex flex-col">
                  <div className="flex flex-1 flex-col rounded-2xl border border-[#DDE5EE] bg-[#F4F7FA]/65 p-6 sm:p-7 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#112B44] text-[#34D399]">
                        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <span className="font-mono text-xs font-bold text-[#64748B]">{step.num}</span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-bold text-[#112B44]">{step.title}</h3>
                      <p className="text-sm leading-relaxed text-[#425466]">{step.description}</p>
                    </div>
                  </div>

                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 -right-6 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#DDE5EE] bg-white text-[#077A57] shadow-xs md:flex"
                    >
                      <ArrowRight className="h-4 w-4" strokeWidth={2} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* 3. CITIZEN-FRIENDLY OPD AVERAGE SCORE SUMMARY (NO TECHNICAL CHART) */}
      <section className="border-b border-[#DDE5EE] bg-[#F4F7FA] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="daylight-card rounded-2xl p-6 sm:p-8 lg:p-10">
            {portalQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <Skeleton className="h-32 w-full lg:col-span-7" />
                <Skeleton className="h-32 w-full lg:col-span-5" />
              </div>
            ) : (
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                {/* Primary Focus: Average Score */}
                <div className="space-y-5 lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
                      Kinerja Layanan Cilacap
                    </span>
                    {avgComplianceScore !== null && (
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold',
                          scoreGrade.badgeClass,
                        )}
                      >
                        {scoreGrade.label}
                      </span>
                    )}
                  </div>

                  <ComplianceGauge
                    value={avgComplianceScore ?? 0}
                    label="Skor Rata-Rata Kinerja Dinas"
                    sublabel="Rata-rata penilaian ketepatan waktu dan penyelesaian laporan dari seluruh dinas di Kabupaten Cilacap."
                    tone={scoreGrade.tone}
                    size={108}
                  />
                </div>

                {/* Calm Honest Summary Numbers (BR-014: APBD strictly separate from Tuntas Fisik) */}
                <div className="space-y-6 border-t border-[#DDE5EE] pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                  <div className="grid grid-cols-3 gap-4 tabular-nums">
                    <div className="space-y-1">
                      <div className="font-display text-2xl font-extrabold text-[#077A57] sm:text-3xl">
                        <CountUpNumber value={stats?.verifiedPhysical} />
                      </div>
                      <div className="text-xs font-semibold text-[#425466]">Tuntas Fisik</div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-display text-2xl font-extrabold text-[#112B44] sm:text-3xl">
                        <CountUpNumber value={stats?.pendingSignOff} />
                      </div>
                      <div className="text-xs font-semibold text-[#425466]">Konfirmasi Warga</div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-display text-2xl font-extrabold text-[#1E40AF] sm:text-3xl">
                        <CountUpNumber value={stats?.budgetScheduled} />
                      </div>
                      <div className="text-xs font-semibold text-[#425466]">Terjadwal APBD</div>
                    </div>
                  </div>

                  <div>
                    <Link
                      to="/rapor-opd"
                      className="inline-flex min-h-[42px] items-center gap-2 text-sm font-bold text-[#077A57] hover:text-[#066346] hover:underline no-underline"
                    >
                      <span>Lihat Rapor Lengkap per Dinas</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. RECENT CILACAP REPORTS — 3 CLEAN BREATHABLE CARDS (MAX 4 ELEMENTS EACH) */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
                Pantauan Publik
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#112B44] sm:text-3xl">
                Laporan Terbaru di Cilacap
              </h2>
            </div>

            <Link
              to="/peta"
              className="inline-flex min-h-[42px] items-center gap-1.5 text-sm font-bold text-[#077A57] hover:text-[#066346] hover:underline no-underline"
            >
              <span>Lihat semua di Peta</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </div>

          {portalQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <Skeleton className="h-72 w-full rounded-2xl" />
              <Skeleton className="h-72 w-full rounded-2xl" />
              <Skeleton className="h-72 w-full rounded-2xl" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {recentReports.map((report) => (
                <Link
                  key={report.id}
                  to={`/tiket/${report.ticketCode}`}
                  className="group daylight-card flex flex-col overflow-clip rounded-2xl no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-[#112B44]"
                >
                  {/* 1. Clean Photo */}
                  <div className="aspect-[16/10] w-full overflow-clip bg-[#EBF1F6]">
                    <img
                      src={
                        report.beforePhotoUrl ??
                        report.photos[0]?.url ??
                        '/images/road-sadabumi.jpg'
                      }
                      alt={report.title}
                      loading="lazy"
                      className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>

                  {/* 2–4. Status, Title, District */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="space-y-2.5">
                      <StatusIndicator status={report.status} compact />
                      <h3 className="line-clamp-2 text-base font-bold leading-snug text-[#112B44] group-hover:text-[#077A57] transition-colors">
                        {report.title}
                      </h3>
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
                      <span>Kec. {districtName(report.districtId)}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
