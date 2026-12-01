import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronUp,
  Clock,
  Lock,
  MapPin,
  Navigation,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { DualTrackMotif } from '@/components/brand/DualTrackMotif';
import { ComplianceGauge } from '@/components/charts/ComplianceGauge';
import { OpdBreakdownChart } from '@/components/charts/OpdBreakdownChart';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { Button } from '@/components/ui/Button';
import { CountUpNumber } from '@/components/ui/CountUpNumber';
import { Skeleton } from '@/components/ui/Input';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { useAuth } from '@/context/AuthContext';
import { pastaraService } from '@/services/pastaraService';
import { cn } from '@/lib/cn';

const ESCROW_STEPS = [
  {
    id: 0,
    num: '01',
    title: 'Laporan & Jalur Tepat (Operasional vs APBD)',
    summary:
      'Laporan masuk diarahkan otomatis ke OPD berwenang. Perbaikan rutin masuk SLA 24–72 jam; proyek berat masuk Jalur 2 Terjadwal APBD dengan nomor RKA — tidak pernah diklaim selesai.',
    icon: CalendarClock,
  },
  {
    id: 1,
    num: '02',
    title: 'Bukti Foto Lapangan Ber-Geotag Wajib',
    summary:
      'Petugas wajib mengunggah foto sesudah perbaikan. Sistem menghitung jarak Haversine antara lokasi laporan dan lokasi foto untuk mendeteksi klaim fiktif secara otomatis.',
    icon: Camera,
  },
  {
    id: 2,
    num: '03',
    title: 'Persetujuan atau Hak Veto Warga',
    summary:
      'Admin OPD dan Petugas tidak memiliki tombol tutup tiket. Hanya pelapor yang berhak menyetujui penutupan atau menolak disertai foto bukti ke sidang Inspektorat Daerah.',
    icon: Scale,
  },
] as const;

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [quickCode, setQuickCode] = useState('');
  const [heroProofKey, setHeroProofKey] = useState<'pju' | 'drain'>('pju');
  const [escrowStep, setEscrowStep] = useState<0 | 1 | 2>(0);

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
  const serverTime = portalQuery.data?.serverTime ?? new Date().toISOString();
  const units = masterQuery.data?.units ?? [];
  const districts = useMemo(() => masterQuery.data?.districts ?? [], [masterQuery.data?.districts]);
  const categories = masterQuery.data?.categories ?? [];

  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? 'Unit Kerja';
  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? 'Cilacap';

  const heroPju = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-PJU20491') ?? reports[0] ?? null,
    [reports],
  );
  const sadabumiCase = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-SD851313') ?? null,
    [reports],
  );
  const sidarejaCase = useMemo(
    () => reports.find((r) => r.ticketCode === 'PST-DRN44821') ?? null,
    [reports],
  );

  const activeHeroTicket = heroProofKey === 'pju' ? heroPju : (sidarejaCase ?? heroPju);

  const avgSlaCompliance = useMemo(() => {
    const valid = scorecards.filter((s) => s.slaComplianceRate !== null);
    if (valid.length === 0) return null;
    const sum = valid.reduce((acc, s) => acc + (s.slaComplianceRate ?? 0), 0);
    return Math.round(sum / valid.length);
  }, [scorecards]);

  const avgComplianceScore = useMemo(() => {
    const valid = scorecards.filter((s) => s.complianceScore !== null);
    if (valid.length === 0) return 0;
    const sum = valid.reduce((acc, s) => acc + (s.complianceScore ?? 0), 0);
    return Math.round(sum / valid.length);
  }, [scorecards]);

  const topScorecard = useMemo(() => {
    const ranked = [...scorecards]
      .filter((s) => s.complianceScore !== null)
      .sort((a, b) => (b.complianceScore ?? 0) - (a.complianceScore ?? 0));
    return ranked[0] ?? null;
  }, [scorecards]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of reports) {
      map.set(r.categoryId, (map.get(r.categoryId) ?? 0) + 1);
    }
    return map;
  }, [reports]);

  // Top 5 most active Cilacap districts for interactive hotspot card
  const districtHotspots = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; total: number; resolved: number; apbd: number; active: number }
    >();
    for (const r of reports) {
      if (r.status === 'REJECTED') continue;
      const existing = map.get(r.districtId) ?? {
        id: r.districtId,
        name: districts.find((d) => d.id === r.districtId)?.name ?? 'Cilacap',
        total: 0,
        resolved: 0,
        apbd: 0,
        active: 0,
      };
      existing.total += 1;
      if (
        r.status === 'VERIFIED_CLOSED' ||
        r.status === 'AUTO_VERIFIED_CLOSED' ||
        r.status === 'CLOSED_BY_AUDIT'
      ) {
        existing.resolved += 1;
      } else if (r.status === 'BUDGET_SCHEDULED') {
        existing.apbd += 1;
      } else {
        existing.active += 1;
      }
      map.set(r.districtId, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [reports, districts]);

  const totalValid = Math.max(1, stats?.totalValid ?? 1);
  const pctVerifiedBar = stats ? Math.round((stats.verifiedPhysical / totalValid) * 100) : 0;
  const pctApbdBar = stats ? Math.round((stats.budgetScheduled / totalValid) * 100) : 0;
  const pctEscrowBar = stats ? Math.round((stats.pendingSignOff / totalValid) * 100) : 0;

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
      navigate('/lacak');
    }
  };

  return (
    <div className="bg-white text-[#112B44]">
      {/* 1. DAYLIGHT HERO WITH SIGNATURE NAVY-EMERALD FRAMED LIVE PROOF */}
      <section className="daylight-hero-tint relative overflow-clip border-b border-[#DDE5EE]">
        <CilacapTopoPattern className="absolute inset-0 h-full w-full" />
        <DualTrackMotif
          variant="light"
          className="absolute -top-12 -right-12 hidden h-72 w-72 lg:block"
        />

        <div className="relative mx-auto max-w-[1380px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Daylight Narrative (6 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="space-y-6 lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#0D986E]/30 bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-bold text-[#077A57]">
                <span className="relative flex h-2.5 w-2.5 items-center justify-center" aria-hidden="true">
                  <span className="live-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#0D986E]" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0D986E]" />
                </span>
                <span>Portal Resolusi Layanan Publik · Kabupaten Cilacap</span>
              </div>

              <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.035em] text-[#112B44] sm:text-5xl lg:text-[52px]">
                Laporan Warga{' '}
                <span className="text-[#077A57]">Tidak Pernah</span>{' '}
                Ditutup Sepihak.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#425466] sm:text-[17px]">
                Setiap pengaduan dikunci dalam{' '}
                <strong className="font-semibold text-[#112B44]">Escrow Konfirmasi Warga</strong>{' '}
                berbasis bukti foto sebelum–sesudah dan validasi geotag. Pekerjaan lintas tahun
                dipisahkan jujur ke{' '}
                <strong className="font-semibold text-[#112B44]">Terjadwal APBD</strong>.
              </p>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  variant="primary"
                  onClick={() => navigate(user?.role === 'WARGA' ? '/lapor' : '/masuk')}
                >
                  <span>Buat Laporan Baru</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                </Button>
                <Button size="lg" variant="outline" onClick={() => navigate('/peta')}>
                  <MapPin className="h-4 w-4 text-[#077A57]" strokeWidth={2} aria-hidden="true" />
                  <span>Buka Peta Cilacap</span>
                </Button>
              </div>

              {/* Clean Integrated Quick Track Bar */}
              <search className="pt-1">
                <form
                  onSubmit={handleQuickTrack}
                  aria-label="Lacak cepat kode tiket"
                  className="flex max-w-lg flex-col gap-2 rounded-xl border border-[#CDD5E0] bg-white p-1.5 shadow-[0_2px_10px_rgba(17,43,68,0.06)] sm:flex-row sm:items-center"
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
                      placeholder="Ketik kode tiket (mis. PST-PJU20491)"
                      className="min-h-[42px] w-full rounded-lg bg-transparent py-2 pr-3 pl-9 font-mono text-sm text-[#112B44] placeholder:font-sans placeholder:text-[#64748B] focus:outline-none"
                    />
                  </div>
                  <Button type="submit" size="sm" variant="subtle" className="sm:shrink-0">
                    Lacak Tiket
                  </Button>
                </form>
              </search>
            </motion.div>

            {/* Right Interactive Live Proof Switcher with Navy-Emerald Architectural Frame (6 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06, ease: 'easeOut' }}
              className="lg:col-span-6"
            >
              <div className="daylight-card overflow-clip rounded-2xl">
                {/* Signature Deep Navy Top Architectural Header Bar + Emerald Stripe */}
                <div className="border-b-[3px] border-b-[#0D986E] bg-[#112B44] px-4 py-3 text-white sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-white/10 p-1">
                      <button
                        type="button"
                        onClick={() => setHeroProofKey('pju')}
                        className={cn(
                          'min-h-[34px] rounded-md px-3 text-xs font-semibold transition-all cursor-pointer border-0',
                          heroProofKey === 'pju'
                            ? 'bg-white text-[#112B44] shadow-xs'
                            : 'bg-transparent text-[#D6E4F0] hover:text-white',
                        )}
                      >
                        Lampu PJU Cilacap Tengah
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroProofKey('drain')}
                        className={cn(
                          'min-h-[34px] rounded-md px-3 text-xs font-semibold transition-all cursor-pointer border-0',
                          heroProofKey === 'drain'
                            ? 'bg-white text-[#112B44] shadow-xs'
                            : 'bg-transparent text-[#D6E4F0] hover:text-white',
                        )}
                      >
                        Drainase Pasar Sidareja
                      </button>
                    </div>

                    {activeHeroTicket && (
                      <span className="font-mono text-xs font-bold text-[#34D399] tabular-nums">
                        {activeHeroTicket.ticketCode}
                      </span>
                    )}
                  </div>
                </div>

                {/* White Daylight Stage inside Navy-Emerald Frame */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <AnimatePresence mode="wait">
                    {activeHeroTicket ? (
                      <motion.div
                        key={activeHeroTicket.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusIndicator status={activeHeroTicket.status} />
                          <SlaCountdown report={activeHeroTicket} serverTime={serverTime} compact />
                        </div>

                        <BeforeAfterSlider
                          photos={activeHeroTicket.photos}
                          currentCycle={activeHeroTicket.currentCycle}
                          geotagToleranceMeters={activeHeroTicket.geotagToleranceMeters}
                          defaultPosition={48}
                        />

                        {/* Concise Trust Facts + Direct Audit Link */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE5EE] pt-3 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F7FA] px-2.5 py-1 font-semibold text-[#112B44]">
                              <Navigation className="h-3 w-3 text-[#077A57]" strokeWidth={2} />
                              Geotag Haversine
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F7FA] px-2.5 py-1 font-semibold text-[#112B44]">
                              <Clock className="h-3 w-3 text-[#077A57]" strokeWidth={2} />
                              SLA Dijeda Otomatis
                            </span>
                          </div>
                          <Link
                            to={`/tiket/${activeHeroTicket.ticketCode}`}
                            className="inline-flex shrink-0 items-center gap-1 font-bold text-[#077A57] hover:text-[#066346] no-underline"
                          >
                            <span>Tinjau Bukti &amp; Audit</span>
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                          </Link>
                        </div>
                      </motion.div>
                    ) : (
                      <Skeleton className="aspect-[16/10] w-full" />
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. SIGNATURE CIVIC DEEP NAVY ACCOUNTABILITY PULSE BAND (60-30-10 Contrast Anchor) */}
      <section
        aria-label="Ringkasan akuntabilitas publik"
        className="border-t-[3px] border-t-[#0D986E] bg-[#112B44] text-white"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 divide-y divide-white/12 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x tabular-nums">
            <div className="py-6 sm:pr-6 lg:px-6 lg:first:pl-0">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#34D399]">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                <span>Tuntas Fisik Terverifikasi</span>
              </div>
              <div className="mt-2 font-display text-4xl font-extrabold text-white">
                <CountUpNumber value={stats?.verifiedPhysical} />
              </div>
              <div className="mt-3 h-1.5 w-full overflow-clip rounded-full bg-white/12">
                <div style={{ width: `${pctVerifiedBar}%` }} className="h-full rounded-full bg-[#0D986E]" />
              </div>
              <p className="mt-2 text-xs text-[#C9D7E6]">
                {pctVerifiedBar}% dari laporan valid disahkan pelapor atau audit.
              </p>
            </div>

            <div className="py-6 sm:pl-6 lg:px-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                <span className="h-2 w-2 rounded-full bg-[#60A5FA]" aria-hidden="true" />
                <span>Terjadwal APBD (Terpisah)</span>
              </div>
              <div className="mt-2 font-display text-4xl font-extrabold text-white">
                <CountUpNumber value={stats?.budgetScheduled} />
              </div>
              <div className="mt-3 h-1.5 w-full overflow-clip rounded-full bg-white/12">
                <div style={{ width: `${Math.max(12, pctApbdBar)}%` }} className="h-full rounded-full bg-[#60A5FA]" />
              </div>
              <p className="mt-2 text-xs text-[#C9D7E6]">
                Komitmen RKA lintas tahun — tidak dihitung tuntas fisik.
              </p>
            </div>

            <div className="py-6 sm:border-t sm:border-white/12 sm:pr-6 lg:border-t-0 lg:px-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FCD34D]">
                <span className="h-2 w-2 rounded-full bg-[#FBBF24]" aria-hidden="true" />
                <span>Menunggu Konfirmasi Warga</span>
              </div>
              <div className="mt-2 font-display text-4xl font-extrabold text-white">
                <CountUpNumber value={stats?.pendingSignOff} />
              </div>
              <div className="mt-3 h-1.5 w-full overflow-clip rounded-full bg-white/12">
                <div style={{ width: `${Math.max(12, pctEscrowBar)}%` }} className="h-full rounded-full bg-[#FBBF24]" />
              </div>
              <p className="mt-2 text-xs text-[#C9D7E6]">
                Terkunci di Escrow 72 jam agar warga dapat memeriksa bukti.
              </p>
            </div>

            <div className="py-6 sm:border-t sm:border-white/12 sm:pl-6 lg:border-t-0 lg:pl-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D6E4F0]">
                <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
                <span>Kepatuhan SLA Lintas OPD</span>
              </div>
              <div className="mt-2 font-display text-4xl font-extrabold text-[#34D399]">
                <CountUpNumber value={avgSlaCompliance} suffix="%" />
              </div>
              <div className="mt-3 h-1.5 w-full overflow-clip rounded-full bg-white/12">
                <div style={{ width: `${avgSlaCompliance ?? 0}%` }} className="h-full rounded-full bg-[#34D399]" />
              </div>
              <p className="mt-2 text-xs text-[#C9D7E6]">
                Dari total {stats ? stats.totalValid : '—'} laporan valid di 24 kecamatan Cilacap.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE 3-STEP ESCROW WALKTHROUGH (Pure White) */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl space-y-2">
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
              01 · Cara Kerja Escrow PASTARA
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#112B44] sm:text-4xl">
              Mengakhiri Penutupan Sepihak dalam Dua Menit
            </h2>
            <p className="text-[15px] text-[#425466] leading-relaxed">
              Klik tiap tahapan untuk melihat bagaimana PASTARA mengunci alur resolusi agar setiap
              tiket hanya ditutup setelah perbaikan fisik terbukti di lapangan.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Interactive Step Selector (5 cols) */}
            <div className="space-y-3 lg:col-span-5">
              {ESCROW_STEPS.map((s) => {
                const active = escrowStep === s.id;
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setEscrowStep(s.id)}
                    aria-pressed={active}
                    className={cn(
                      'relative w-full rounded-2xl border p-5 text-left transition-all cursor-pointer',
                      active
                        ? 'border-[#0D986E] bg-[#ECFDF5]/65 shadow-[0_6px_20px_-8px_rgba(13,152,110,0.2)]'
                        : 'border-[#DDE5EE] bg-white hover:border-[#112B44]/40 hover:bg-[#F4F7FA]/70',
                    )}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
                          active ? 'bg-[#112B44] text-[#34D399]' : 'bg-[#F4F7FA] text-[#112B44]',
                        )}
                      >
                        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#077A57]">{s.num}</span>
                          <span className="text-[15px] font-bold text-[#112B44]">{s.title}</span>
                        </div>
                        <p className="text-sm leading-relaxed text-[#425466]">{s.summary}</p>
                      </div>
                    </div>
                  </button>
                );
              })}

              <div className="rounded-xl border border-[#DDE5EE] border-l-4 border-l-[#112B44] bg-[#F4F7FA] px-4 py-3 text-xs leading-relaxed text-[#425466]">
                <strong className="text-[#112B44]">Kontras sistem lama:</strong> Pada kanal satu arah
                konvensional, laporan jalan rusak kerap ditutup dalam hitungan menit hanya dengan
                balasan &ldquo;diusulkan tahun depan&rdquo; tanpa foto bukti dan tanpa persetujuan warga.
              </div>
            </div>

            {/* Right Interactive Live Ticket State Preview with Navy Header & Dynamic Progress Bar (7 cols) */}
            <div className="lg:col-span-7">
              <div className="daylight-card overflow-clip rounded-2xl min-h-[390px] flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#112B44] px-6 py-4 text-white">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                        Simulasi Status Tiket · Langkah 0{escrowStep + 1} / 03
                      </span>
                    </div>
                    <span className="rounded-md bg-white/12 px-2.5 py-1 font-mono text-xs font-bold text-[#34D399]">
                      PST-PJU20491
                    </span>
                  </div>
                  {/* Dynamic Emerald Step Progress Bar */}
                  <div className="h-1.5 w-full bg-[#EBF1F6]">
                    <motion.div
                      animate={{ width: `${((escrowStep + 1) / 3) * 100}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                      className="h-full bg-[#0D986E]"
                    />
                  </div>
                </div>

                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-center">
                  <AnimatePresence mode="wait">
                    {escrowStep === 0 && (
                      <motion.div
                        key="step-0"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-5"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#077A57]">
                            Pemisahan Jalur Penanganan Otomatis
                          </div>
                          <h3 className="text-xl font-bold text-[#112B44]">
                            Tidak Ada Lagi Usulan Anggaran yang Disamarkan Jadi &ldquo;Selesai&rdquo;
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#077A57]">JALUR 1 · OPERASIONAL</span>
                              <span className="font-mono text-xs font-bold text-[#112B44]">SLA 24–72j</span>
                            </div>
                            <div className="text-sm font-bold text-[#112B44]">
                              Lampu PJU, Tambal Lubang, Drainase
                            </div>
                            <p className="text-xs text-[#425466] leading-relaxed">
                              Timer SLA berjalan ketat begitu petugas lapangan ditugaskan. Lewat
                              tenggat langsung tercatat pada Rapor OPD.
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/65 p-4 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#1E40AF]">JALUR 2 · TERJADWAL APBD</span>
                              <span className="font-mono text-xs font-bold text-[#1E40AF]">RKA 2027</span>
                            </div>
                            <div className="text-sm font-bold text-[#112B44]">
                              Rekonstruksi Jalan Desa Sadabumi
                            </div>
                            <p className="text-xs text-[#1E3A8A] leading-relaxed">
                              Wajib unggah nomor RKA &amp; pembaruan milestone triwulan. Tidak pernah
                              masuk hitungan Tuntas Fisik.
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {escrowStep === 1 && (
                      <motion.div
                        key="step-1"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-5"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#077A57]">
                            Validasi Bukti Foto &amp; Koordinat Haversine
                          </div>
                          <h3 className="text-xl font-bold text-[#112B44]">
                            Foto Diambil Jauh dari Lokasi Langsung Ditandai Anomali
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="rounded-xl border border-[#0D986E]/35 bg-[#ECFDF5]/60 p-4 space-y-2">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#077A57]">
                              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                              <span>LOKASI TERVALIDASI · 42 METER</span>
                            </div>
                            <p className="text-xs text-[#425466] leading-relaxed">
                              Foto perbaikan PJU Jl. Gatot Subroto berada dalam radius toleransi 100 m
                              dari titik laporan warga. Timer SLA dijeda otomatis.
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 space-y-2">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#991B1B]">
                              <AlertTriangle className="h-4 w-4" strokeWidth={2} />
                              <span>PERINGATAN GEOTAG · 850 METER</span>
                            </div>
                            <p className="text-xs text-[#7F1D1D] leading-relaxed">
                              Foto klaim drainase Pasar Sidareja melampaui batas toleransi. Peringatan
                              tampil terbuka untuk warga &amp; auditor Inspektorat.
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {escrowStep === 2 && (
                      <motion.div
                        key="step-2"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-5"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#077A57]">
                            Escrow Citizen Sign-Off (72 Jam)
                          </div>
                          <h3 className="text-xl font-bold text-[#112B44]">
                            Kunci Penutupan Ada di Tangan Pelapor
                          </h3>
                        </div>

                        <div className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#112B44]">
                              <Lock className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2} />
                              <span>Admin OPD &amp; Petugas: Tombol Tutup Dinonaktifkan</span>
                            </span>
                            <span className="font-mono font-bold text-[#92400E]">Sisa 66j 12m</span>
                          </div>
                          <div className="flex flex-wrap gap-2.5 pt-1">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#077A57] px-3.5 py-2 text-xs font-bold text-white">
                              <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                              Setuju, Masalah Sudah Tuntas
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626] bg-white px-3.5 py-2 text-xs font-bold text-[#991B1B]">
                              Tolak &amp; Ajukan Sengketa Inspektorat
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE5EE] bg-[#F4F7FA] px-6 py-4 text-xs text-[#425466]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#112B44]">
                    <ShieldCheck className="h-4 w-4 text-[#077A57]" strokeWidth={2} />
                    <span>Jejak audit permanen tercatat untuk setiap transisi status</span>
                  </span>
                  <Link
                    to="/tiket/PST-PJU20491"
                    className="font-bold text-[#077A57] hover:underline no-underline"
                  >
                    Uji langsung pada tiket demo →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. CATEGORY CHIPS + HOTSPOT 5 KECAMATAN + FEATURED REAL CILACAP CASES (Cool Mist #F4F7FA) */}
      <section className="border-y border-[#DDE5EE] bg-[#F4F7FA] py-16">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
                02 · Rekam Lapangan &amp; Sebaran 24 Kecamatan
              </div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#112B44] sm:text-4xl">
                Pantau Masalah Nyata di Seluruh Kabupaten Cilacap
              </h2>
            </div>
            <Link
              to="/peta"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#112B44] px-4 text-sm font-semibold text-white hover:bg-[#1A3D5F] no-underline transition-colors"
            >
              <span>Jelajahi {reports.length || 52} Laporan di Peta</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          {/* Interactive 7 Category Chips -> pre-filter /peta?category=... */}
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const count = categoryCounts.get(cat.id) ?? 0;
              return (
                <Link
                  key={cat.id}
                  to={`/peta?category=${encodeURIComponent(cat.id)}`}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#DDE5EE] bg-white px-4 text-sm font-semibold text-[#112B44] hover:border-[#0D986E] hover:bg-[#ECFDF5] no-underline transition-colors shadow-[0_1px_2px_rgba(17,43,68,0.03)]"
                >
                  <span>{cat.shortName}</span>
                  <span className="rounded-full bg-[#EBF1F6] px-2 py-0.5 font-mono text-xs font-bold text-[#112B44] tabular-nums">
                    {count}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* NEW: Interactive 5-District Hotspot Activity Strip (-> /peta?district=...) */}
          {districtHotspots.length > 0 && (
            <div className="daylight-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#077A57]" strokeWidth={2} aria-hidden="true" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#112B44]">
                    Hotspot Kecamatan Teraktif (Klik untuk Buka Peta Wilayah)
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#425466]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#0D986E]" />
                    Tuntas Fisik
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#112B44]" />
                    Aktif / Escrow
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                    APBD
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {districtHotspots.map((d) => {
                  const pRes = Math.round((d.resolved / d.total) * 100);
                  const pAct = Math.round((d.active / d.total) * 100);
                  const pApbd = Math.max(0, 100 - pRes - pAct);
                  return (
                    <Link
                      key={d.id}
                      to={`/peta?district=${encodeURIComponent(d.id)}`}
                      className="group rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-3.5 no-underline transition-all hover:-translate-y-0.5 hover:border-[#0D986E] hover:bg-white"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-bold text-[#112B44] group-hover:text-[#077A57]">
                          Kec. {d.name}
                        </span>
                        <span className="font-mono text-xs font-extrabold text-[#112B44] tabular-nums">
                          {d.total}
                        </span>
                      </div>
                      <div className="mt-2.5 flex h-2 w-full overflow-clip rounded-full bg-[#DDE5EE]">
                        <div style={{ width: `${pRes}%` }} className="bg-[#0D986E]" />
                        <div style={{ width: `${pAct}%` }} className="bg-[#112B44]" />
                        <div style={{ width: `${pApbd}%` }} className="bg-[#2563EB]" />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-[#425466] tabular-nums">
                        <span>{d.resolved} tuntas</span>
                        <span>{d.active + d.apbd} berjalan</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Asymmetric 3-Case Editorial Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {sadabumiCase && (
              <Link
                to={`/tiket/${sadabumiCase.ticketCode}`}
                className="group daylight-card flex flex-col overflow-clip rounded-2xl no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-[#112B44] lg:col-span-7"
              >
                <div className="relative aspect-[16/10] w-full overflow-clip bg-[#EBF1F6]">
                  <img
                    src={sadabumiCase.photos[0]?.url ?? '/images/road-sadabumi.jpg'}
                    alt={sadabumiCase.title}
                    className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                    <span className="rounded-md bg-[#112B44] px-3 py-1 font-mono text-xs font-bold text-white shadow-xs">
                      JALUR 2 · APBD {sadabumiCase.budgetSchedule?.fiscalYear ?? 2027}
                    </span>
                    <span className="rounded-md bg-white/95 px-2.5 py-1 font-mono text-xs font-bold text-[#112B44]">
                      {sadabumiCase.ticketCode}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusIndicator status={sadabumiCase.status} />
                      <span className="font-mono text-xs font-semibold text-[#1E40AF]">
                        {sadabumiCase.budgetSchedule?.proposalRefNumber}
                      </span>
                    </div>
                    <h3 className="text-2xl font-extrabold leading-snug tracking-tight text-[#112B44] group-hover:text-[#077A57] transition-colors">
                      {sadabumiCase.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#425466]">
                      {sadabumiCase.descriptionSanitized}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE5EE] pt-4 text-sm">
                    <span className="text-[#425466]">
                      Kec. {districtName(sadabumiCase.districtId)} ·{' '}
                      <strong className="text-[#112B44]">{unitName(sadabumiCase.opdUnitId)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#112B44] tabular-nums">
                      <ChevronUp className="h-4 w-4 text-[#077A57]" strokeWidth={2.2} />
                      {sadabumiCase.upvoteCount} dukungan warga
                    </span>
                  </div>
                </div>
              </Link>
            )}

            <div className="flex flex-col gap-6 lg:col-span-5">
              {heroPju && (
                <Link
                  to={`/tiket/${heroPju.ticketCode}`}
                  className="group daylight-card flex flex-1 flex-col justify-between overflow-clip rounded-2xl border-l-4 border-l-[#0D986E] no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0D986E]"
                >
                  <div className="grid h-full grid-cols-1 sm:grid-cols-12">
                    <div className="aspect-[16/10] sm:aspect-auto sm:col-span-5 overflow-clip bg-[#EBF1F6]">
                      <img
                        src={
                          heroPju.photos.find((p) => p.type === 'AFTER')?.url ??
                          '/images/pju-after.jpg'
                        }
                        alt={heroPju.title}
                        className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="flex flex-col justify-between gap-3 p-5 sm:col-span-7">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <StatusIndicator status={heroPju.status} compact />
                          <span className="font-mono text-xs text-[#64748B]">
                            {heroPju.ticketCode}
                          </span>
                        </div>
                        <h3 className="text-[17px] font-bold leading-snug text-[#112B44] group-hover:text-[#077A57] transition-colors">
                          {heroPju.title}
                        </h3>
                        <p className="line-clamp-2 text-sm text-[#425466]">
                          {heroPju.officerLastNote}
                        </p>
                      </div>
                      <SlaCountdown report={heroPju} serverTime={serverTime} compact />
                    </div>
                  </div>
                </Link>
              )}

              {sidarejaCase && (
                <Link
                  to={`/tiket/${sidarejaCase.ticketCode}`}
                  className="group daylight-card flex flex-1 flex-col justify-between overflow-clip rounded-2xl border-l-4 border-l-[#112B44] no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DC2626]"
                >
                  <div className="grid h-full grid-cols-1 sm:grid-cols-12">
                    <div className="aspect-[16/10] sm:aspect-auto sm:col-span-5 overflow-clip bg-[#EBF1F6]">
                      <img
                        src={sidarejaCase.photos[0]?.url ?? '/images/drain-sidareja.jpg'}
                        alt={sidarejaCase.title}
                        className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="flex flex-col justify-between gap-3 p-5 sm:col-span-7">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <StatusIndicator status={sidarejaCase.status} compact />
                          <span className="font-mono text-xs text-[#64748B]">
                            {sidarejaCase.ticketCode}
                          </span>
                        </div>
                        <h3 className="text-[17px] font-bold leading-snug text-[#112B44] group-hover:text-[#991B1B] transition-colors">
                          {sidarejaCase.title}
                        </h3>
                        <p className="line-clamp-2 text-sm text-[#425466]">
                          Pelapor mengajukan hak veto disertai foto pembanding; sedang diaudit
                          Inspektorat Daerah.
                        </p>
                      </div>
                      <RiskFlag kind="geotag" label="Peringatan lokasi foto: 850 m" />
                    </div>
                  </div>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. RADIAL COMPLIANCE GAUGES + OPD SCORECARD CHART (Pure White) */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <div className="space-y-2.5">
                <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#077A57]">
                  03 · Rapor Kepatuhan Publik
                </div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#112B44]">
                  Kinerja Setiap Dinas Terbuka untuk Diuji Warga
                </h2>
                <p className="text-sm leading-relaxed text-[#425466]">
                  Skor kepatuhan dihitung transparan dari kepatuhan SLA (50%), tuntas fisik nyata
                  (30%), dan rendahnya rasio sengketa (20%). Proyek Terjadwal APBD tampil terpisah.
                </p>
              </div>

              {/* Radial SVG Compliance Gauges */}
              {!portalQuery.isLoading && (
                <div className="space-y-4 rounded-2xl border border-[#DDE5EE] bg-[#F4F7FA] p-5">
                  <ComplianceGauge
                    value={avgComplianceScore}
                    label="Rata-rata Skor Kepatuhan Kabupaten"
                    sublabel="Gabungan seluruh OPD dan Pemdes aktif di Cilacap."
                    tone="navy"
                    size={92}
                  />
                  {topScorecard && (
                    <div className="border-t border-[#DDE5EE] pt-4">
                      <ComplianceGauge
                        value={topScorecard.complianceScore ?? 0}
                        label={`Tertinggi: ${topScorecard.unitName}`}
                        sublabel={`Kepatuhan SLA ${topScorecard.slaComplianceRate ?? 0}% · ${topScorecard.validTickets} tiket valid.`}
                        tone="emerald"
                        size={92}
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <Button variant="primary" onClick={() => navigate('/rapor-opd')}>
                  <span>Buka Rapor OPD Lengkap</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="daylight-card rounded-2xl p-5 sm:p-6 lg:col-span-7">
              {portalQuery.isLoading ? (
                <Skeleton className="h-72 w-full" />
              ) : (
                <OpdBreakdownChart
                  scorecards={scorecards}
                  reports={reports}
                  maxUnits={6}
                  height={320}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. ARCHITECTURAL CLOSING CTA BAND (Signature Deep Navy #112B44 + DualTrackMotif) */}
      <section className="relative overflow-clip bg-[#112B44] text-white">
        <DualTrackMotif
          variant="dark"
          className="absolute -right-8 -bottom-16 h-72 w-72 sm:h-80 sm:w-80"
        />
        <div className="relative mx-auto max-w-[1380px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-[#34D399]">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                <span>Partisipasi Publik Kabupaten Cilacap</span>
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Temukan Fasilitas Publik Bermasalah di Sekitar Anda?
              </h2>
              <p className="text-sm leading-relaxed text-[#D6E4F0] sm:text-base">
                Laporkan titik lokasi lengkap dengan foto kondisi awal, pantau batas waktu SLA
                secara transparan, dan sahkan sendiri hasilnya saat benar-benar tuntas.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate(user?.role === 'WARGA' ? '/lapor' : '/masuk')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0D986E] px-5.5 py-3 text-[15px] font-bold text-[#091827] hover:bg-[#34D399] transition-colors cursor-pointer border-0"
              >
                <span>Buat Laporan Sekarang</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </button>
              <Link
                to="/lacak"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-white/30 bg-white/8 px-5 py-3 text-[15px] font-semibold text-white hover:bg-white/15 no-underline transition-colors"
              >
                <Lock className="h-4 w-4 text-[#34D399]" strokeWidth={2} aria-hidden="true" />
                <span>Lacak Tiket Rahasia</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
