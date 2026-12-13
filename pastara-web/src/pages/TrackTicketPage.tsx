import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSearch,
  HelpCircle,
  Lock,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { CilacapTopoPattern } from '@/components/brand/CilacapTopoPattern';
import { Button } from '@/components/ui/Button';
import { Input, Skeleton } from '@/components/ui/Input';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';
import { buildTicketLinkState } from '@/lib/navigation';
import { isLiveApiMode } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

const MOCK_TRACK_EXAMPLES: Array<{ code: string; token?: string; label: string }> = [
  { code: 'PST-PJU20491', label: 'Lampu Jalan (Menunggu Konfirmasi)' },
  { code: 'PST-SD851313', label: 'Jalan Sadabumi (Masuk Anggaran)' },
  {
    code: 'PST-PRD17943',
    token: 'TKN-PRW7-9431',
    label: 'Sekolah Purwodadi (Rahasia)',
  },
];

const LIVE_DEV_TRACK_EXAMPLES: Array<{ code: string; token?: string; label: string }> = [
  { code: 'PST-ESCROW01', label: 'Lampu PJU (Menunggu Konfirmasi)' },
  { code: 'PST-SADA2027', label: 'Jalan Sadabumi (Masuk Anggaran)' },
  {
    code: 'PST-PURW2027',
    token: 'TKN-DEMO-2027',
    label: 'Sekolah Purwodadi (Rahasia)',
  },
];

const TRACKING_STAGES = [
  {
    step: '01',
    title: 'Laporan Masuk & Diverifikasi',
    desc: 'Tiket otomatis diarahkan ke dinas atau pemerintah desa terkait dan diperiksa kelengkapan lokasinya.',
    dotColor: '#64748B',
    icon: FileSearch,
  },
  {
    step: '02',
    title: 'Dikerjakan / Masuk Anggaran',
    desc: 'Petugas lapangan menangani perbaikan sesuai batas waktu SLA, atau dijadwalkan ke rencana APBD untuk kerusakan berat.',
    dotColor: '#EA580C',
    icon: Wrench,
  },
  {
    step: '03',
    title: 'Konfirmasi Warga (72 Jam)',
    desc: 'Setelah dinas mengunggah foto bukti perbaikan, pelapor berhak menyetujui atau mengajukan sanggahan dalam 72 jam.',
    dotColor: '#D97706',
    icon: Clock,
  },
  {
    step: '04',
    title: 'Selesai Terverifikasi',
    desc: 'Laporan resmi ditutup setelah disetujui pelapor atau diputuskan tuntas melalui pemeriksaan Inspektorat Daerah.',
    dotColor: '#077A57',
    icon: CheckCircle2,
  },
] as const;

const TRACKING_FAQ = [
  {
    q: 'Di mana saya menemukan kode tiket laporan?',
    a: 'Kode tiket berawalan PST- muncul otomatis tepat setelah Anda mengirim laporan dan tersimpan pada menu Dashboard Warga.',
  },
  {
    q: 'Apa perbedaan pelacakan publik dan laporan rahasia?',
    a: 'Laporan publik dapat dipantau langsung dengan kode tiket. Laporan rahasia (misalnya pungli atau pengaduan sensitif) mewajibkan tambahan Kode Rahasia berformat TKN-XXXX-XXXX.',
  },
  {
    q: 'Bagaimana jika perbaikan dinas belum sesuai kondisi lapangan?',
    a: 'Saat status memasuki Konfirmasi Warga (72 Jam), buka detail tiket Anda lalu pilih Tolak & Ajukan Sanggahan beserta foto bukti agar diperiksa Inspektorat.',
  },
] as const;

export default function TrackTicketPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialToken = (searchParams.get('token') ?? '').trim().toUpperCase();

  const [ticketCode, setTicketCode] = useState(
    () => (searchParams.get('code') ?? '').trim().toUpperCase(),
  );
  const [secretToken, setSecretToken] = useState(initialToken);
  const [needsToken, setNeedsToken] = useState(Boolean(initialToken));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const liveMode = isLiveApiMode();
  const showExamples = !liveMode || import.meta.env.DEV;
  const trackExamples = liveMode ? LIVE_DEV_TRACK_EXAMPLES : MOCK_TRACK_EXAMPLES;

  const recentQuery = useQuery({
    queryKey: ['track-recent-reports'],
    queryFn: () => pastaraService.browsePublicReports({ perPage: 4, sortBy: 'newest' }),
  });

  const scorecardQuery = useQuery({
    queryKey: ['public-scorecard', 'all'],
    queryFn: () => pastaraService.getPublicScorecard({ sort: 'compliance_desc' }),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const districts = masterQuery.data?.districts ?? [];
  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? 'Cilacap';
  const recentReports = recentQuery.data?.reports ?? [];
  const stats = scorecardQuery.data?.stats;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ticketCode.trim()) {
      setError('Masukkan kode tiket terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const res = await pastaraService.trackTicket(
        ticketCode.trim(),
        needsToken && secretToken.trim() ? secretToken.trim() : undefined,
      );
      if (res.requiresToken) {
        setNeedsToken(true);
        setLoading(false);
        return;
      }
      const tokenVal = needsToken ? secretToken.trim().toUpperCase() : '';
      const query = tokenVal ? `?token=${encodeURIComponent(tokenVal)}` : '';
      navigate(`/tiket/${res.report.ticketCode}${query}`, {
        state: buildTicketLinkState(location),
      });
    } catch (err) {
      setError(
        err instanceof PastaraApiError
          ? err.message
          : 'Laporan tidak ditemukan atau kode rahasia tidak cocok.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-[#F4F7FA]">
      {/* Architectural Top Hero Band */}
      <section className="daylight-hero-tint relative overflow-clip border-b border-[#DCE3EC]">
        <CilacapTopoPattern
          surface="light"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        />
        <div className="relative z-10 mx-auto max-w-[1180px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[12.5px] font-bold text-[#065F46]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.2} aria-hidden="true" />
                <span>Pelacakan Terbuka · Kabupaten Cilacap</span>
              </div>
              <h1 className="fluid-section-title m-0 font-display font-extrabold text-[#112B44]">
                Lacak Perkembangan Laporan Anda
              </h1>
              <p className="m-0 text-[15.5px] leading-relaxed text-[#425466]">
                Pantau posisi tiket secara real-time, periksa foto bukti perbaikan sebelum dan sesudah,
                serta lakukan konfirmasi penyelesaian langsung menggunakan kode tiket.
              </p>
            </div>

            {stats && (
              <div className="grid grid-cols-3 divide-x divide-[#DCE3EC] rounded-xl border border-[#DCE3EC] bg-white/95 px-2 py-3 text-center shadow-2xs backdrop-blur-xs tabular-nums sm:min-w-[340px]">
                <div className="px-3">
                  <div className="font-display text-[20px] font-extrabold text-[#077A57]">
                    {stats.verifiedPhysical}
                  </div>
                  <div className="text-[12px] font-medium text-[#425466]">Sudah Selesai</div>
                </div>
                <div className="px-3">
                  <div className="font-display text-[20px] font-extrabold text-[#92400E]">
                    {stats.pendingSignOff}
                  </div>
                  <div className="text-[12px] font-medium text-[#425466]">Konfirmasi</div>
                </div>
                <div className="px-3">
                  <div className="font-display text-[20px] font-extrabold text-[#1E40AF]">
                    {stats.budgetScheduled}
                  </div>
                  <div className="text-[12px] font-medium text-[#425466]">Anggaran</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Primary Column: Form + 4-Step Lifecycle */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-5 rounded-2xl border border-[#DCE3EC] bg-white p-6 shadow-xs sm:p-7">
              <div className="flex flex-col gap-3 border-b border-[#EEF2F6] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="m-0 font-display text-[18px] font-extrabold text-[#112B44]">
                    Cari Berdasarkan Kode Tiket
                  </h2>
                  <p className="mt-0.5 mb-0 text-[13.5px] text-[#64748B]">
                    Pilih mode pelacakan sesuai jenis laporan yang Anda kirimkan.
                  </p>
                </div>

                {/* Public vs Secret Mode Switch */}
                <div
                  role="tablist"
                  aria-label="Jenis pelacakan laporan"
                  className="inline-flex shrink-0 rounded-lg border border-[#DCE3EC] bg-[#F4F7FA] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!needsToken}
                    onClick={() => {
                      setNeedsToken(false);
                      setError(null);
                    }}
                    className={cn(
                      'min-h-[36px] shrink-0 whitespace-nowrap rounded-md border-0 px-3 text-[13px] font-semibold transition-colors',
                      !needsToken
                        ? 'bg-[#112B44] text-white shadow-2xs'
                        : 'bg-transparent text-[#425466] hover:text-[#112B44]',
                    )}
                  >
                    Tiket Publik
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={needsToken}
                    onClick={() => {
                      setNeedsToken(true);
                      setError(null);
                    }}
                    className={cn(
                      'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border-0 px-3 text-[13px] font-semibold transition-colors',
                      needsToken
                        ? 'bg-[#077A57] text-white shadow-2xs'
                        : 'bg-transparent text-[#425466] hover:text-[#112B44]',
                    )}
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>Laporan Rahasia</span>
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[14.5px] font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <div role="search" aria-label="Pencarian kode tiket">
                <form onSubmit={handleTrack} className="space-y-4">
                  <div>
                    <label
                      htmlFor="track-code"
                      className="mb-1.5 block text-[14.5px] font-semibold text-[#112B44]"
                    >
                      Kode Tiket
                    </label>
                    <Input
                      id="track-code"
                      name="ticketCode"
                      value={ticketCode}
                      onChange={(e) => {
                        setTicketCode(e.target.value.toUpperCase());
                      }}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder={liveMode ? 'Contoh: PST-ESCROW01' : 'Contoh: PST-PJU20491'}
                      className="font-mono uppercase"
                    />
                  </div>

                  {needsToken && (
                    <div className="space-y-3 rounded-xl border border-[#077A57]/35 bg-[#ECFDF5]/80 p-4">
                      <div className="inline-flex items-center gap-2 text-[14.5px] font-bold text-[#065F46]">
                        <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        <span>Akses Laporan Mode Rahasia</span>
                      </div>
                      <p className="m-0 text-[13px] leading-relaxed text-[#065F46]/90">
                        Masukkan Kode Rahasia yang Anda terima saat mengirim laporan privat untuk
                        membuka rincian dan progres tindak lanjutnya.
                      </p>
                      <div>
                        <label
                          htmlFor="track-token"
                          className="mb-1.5 block text-[14px] font-semibold text-[#112B44]"
                        >
                          Kode Rahasia
                        </label>
                        <Input
                          id="track-token"
                          name="secretToken"
                          value={secretToken}
                          onChange={(e) => setSecretToken(e.target.value.toUpperCase())}
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder="TKN-XXXX-XXXX"
                          className="bg-white font-mono uppercase"
                        />
                      </div>
                    </div>
                  )}

                  <Button type="submit" size="lg" variant="primary" className="w-full" isLoading={loading}>
                    <Search className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>{needsToken ? 'Buka Laporan Rahasia' : 'Lacak Laporan'}</span>
                  </Button>
                </form>
              </div>

              {showExamples && (
                <div className="space-y-2.5 border-t border-[#EEF2F6] pt-4 text-[13.5px]">
                  <div className="font-semibold text-[#425466]">Contoh kode tiket untuk dicoba cepat:</div>
                  <div className="flex flex-wrap gap-2">
                    {trackExamples.map((ex) => (
                      <button
                        key={ex.code}
                        type="button"
                        onClick={() => {
                          setTicketCode(ex.code);
                          setSecretToken(ex.token ?? '');
                          setNeedsToken(Boolean(ex.token));
                          setError(null);
                        }}
                        className="min-h-[40px] rounded-lg border border-[#CBD8E6] bg-[#FAFBFD] px-3 py-1.5 text-[13px] font-medium text-[#112B44] transition-colors hover:border-[#077A57] hover:bg-[#ECFDF5]"
                      >
                        <span className="font-mono font-bold text-[#077A57]">{ex.code}</span>{' '}
                        <span className="text-[#425466]">({ex.label})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 4-Stage Status Guide */}
            <section
              aria-labelledby="tracking-stages-heading"
              className="rounded-2xl border border-[#DCE3EC] bg-white p-6 shadow-xs sm:p-7"
            >
              <div className="mb-5">
                <h2
                  id="tracking-stages-heading"
                  className="m-0 font-display text-[17px] font-extrabold text-[#112B44]"
                >
                  Tahapan Penanganan Laporan PASTARA
                </h2>
                <p className="mt-1 mb-0 text-[13.5px] text-[#64748B]">
                  Setiap laporan melewati tahapan terukur dan tidak dapat ditutup sepihak tanpa persetujuan warga.
                </p>
              </div>

              <ol className="m-0 grid grid-cols-1 gap-4 pl-0 list-none sm:grid-cols-2">
                {TRACKING_STAGES.map((stage) => {
                  const Icon = stage.icon;
                  return (
                    <li
                      key={stage.step}
                      className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: stage.dotColor }}
                            aria-hidden="true"
                          />
                          <span className="font-mono text-[12px] font-bold text-[#64748B]">
                            TAHAP {stage.step}
                          </span>
                        </span>
                        <Icon className="h-4 w-4 text-[#425466]" strokeWidth={1.85} aria-hidden="true" />
                      </div>
                      <h3 className="m-0 text-[14.5px] font-bold text-[#112B44]">{stage.title}</h3>
                      <p className="mt-1 mb-0 text-[13px] leading-relaxed text-[#425466]">
                        {stage.desc}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          {/* Right Supporting Column: Live Recent Public Tickets + Quick FAQ */}
          <aside className="space-y-6 lg:col-span-5">
            <section
              aria-labelledby="recent-public-heading"
              className="overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] px-5 py-4">
                <div>
                  <h2
                    id="recent-public-heading"
                    className="m-0 font-display text-[16px] font-extrabold text-[#112B44]"
                  >
                    Laporan Publik Terbaru
                  </h2>
                  <p className="mt-0.5 mb-0 text-[12.5px] text-[#64748B]">
                    Klik salah satu tiket untuk melihat progresnya langsung.
                  </p>
                </div>
                <Link
                  to="/peta"
                  className="inline-flex shrink-0 items-center gap-1 text-[13px] font-bold text-[#077A57] no-underline hover:underline"
                >
                  <span>Peta</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="divide-y divide-[#EEF2F6]">
                {recentQuery.isLoading ? (
                  <div className="space-y-3 p-5">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-16 w-full" />
                    ))}
                  </div>
                ) : recentQuery.isError ? (
                  <div className="p-5 text-[13.5px] text-[#64748B]">
                    Daftar laporan terbaru belum dapat dimuat saat ini.
                  </div>
                ) : recentReports.length === 0 ? (
                  <div className="p-5 text-[13.5px] text-[#64748B]">
                    Belum ada laporan publik terbaru yang tercatat.
                  </div>
                ) : (
                  recentReports.map((report) => (
                    <Link
                      key={report.id}
                      to={`/tiket/${report.ticketCode}`}
                      state={buildTicketLinkState(location)}
                      className="block px-5 py-3.5 no-underline transition-colors hover:bg-[#F8FAFC]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12.5px] font-bold text-[#077A57]">
                          {report.ticketCode}
                        </span>
                        <StatusIndicator status={report.status} compact />
                      </div>
                      <div className="mt-1 line-clamp-1 text-[14px] font-bold text-[#112B44]">
                        {report.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-[#64748B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                        <span className="truncate">Kec. {districtName(report.districtId)}</span>
                      </div>
                    </Link>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF2F6] bg-[#FAFBFD] px-5 py-3.5">
                <Link
                  to={user ? '/lapor' : '/masuk'}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#077A57] px-3.5 text-[13.5px] font-semibold text-white no-underline transition-colors hover:bg-[#065F46]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  <span>Buat Laporan Baru</span>
                </Link>
                <Link
                  to="/peta"
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#CBD8E6] bg-white px-3.5 text-[13.5px] font-semibold text-[#112B44] no-underline transition-colors hover:border-[#112B44] hover:bg-[#F8FAFC]"
                >
                  <MapPin className="h-4 w-4 text-[#077A57]" strokeWidth={2} aria-hidden="true" />
                  <span>Jelajah Peta</span>
                </Link>
              </div>
            </section>

            {/* Quick Help / FAQ */}
            <section
              aria-labelledby="tracking-faq-heading"
              className="rounded-2xl border border-[#DCE3EC] bg-white p-5 shadow-xs"
            >
              <div className="mb-3 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#077A57]" strokeWidth={2} aria-hidden="true" />
                <h2
                  id="tracking-faq-heading"
                  className="m-0 font-display text-[15.5px] font-extrabold text-[#112B44]"
                >
                  Panduan Singkat Pelacakan
                </h2>
              </div>
              <div className="divide-y divide-[#EEF2F6]">
                {TRACKING_FAQ.map((item, idx) => (
                  <details key={item.q} open={idx === 0} className="group py-3 first:pt-1 last:pb-0">
                    <summary className="flex list-none items-center justify-between gap-2 text-[13.5px] font-bold text-[#112B44] marker:hidden">
                      <span>{item.q}</span>
                      <span
                        aria-hidden="true"
                        className="font-mono text-[14px] text-[#64748B] transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-2 mb-0 text-[13px] leading-relaxed text-[#425466]">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
