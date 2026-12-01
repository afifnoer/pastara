import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { BookmarkCheck, EyeOff, FileText, Plus, ShieldCheck } from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Input';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { pastaraService } from '@/services/pastaraService';

export default function WargaDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [tab, setTab] = useState<'own' | 'watched'>('own');

  const query = useQuery({
    queryKey: ['warga-dashboard'],
    queryFn: () => pastaraService.getWargaDashboard(),
  });

  const unwatchMut = useMutation({
    mutationFn: (reportId: string) => pastaraService.toggleWatchReport(reportId),
    onSuccess: () => {
      notify('Anda berhenti memantau tiket ini (dukungan tetap tercatat).', 'info');
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
    },
  });

  const own = query.data?.own ?? [];
  const watched = query.data?.watched ?? [];
  const serverTime = query.data?.serverTime ?? new Date().toISOString();
  const activeList = tab === 'own' ? own : watched;

  const pendingSignOffTickets = own.filter((r) => r.status === 'PENDING_CITIZEN_SIGN_OFF');

  return (
    <WorkspaceShell
      roleBadge="WARGA PELAPOR"
      unitLabel={user?.name ?? 'Akun Warga'}
      workspaceTitle={tab === 'own' ? 'Laporan Saya' : 'Laporan yang Saya Pantau'}
      workspaceSubtitle="Pantau perkembangan laporan Anda, tinjau foto Before–After sebelum mengesahkan tuntas, dan kelola laporan warga yang Anda dukung."
      escrowNotice="Hanya Anda sebagai pelapor yang dapat menyetujui penutupan tiket Tuntas Fisik atau mengajukan hak veto ke Inspektorat."
      activeNav={tab}
      onSelectNav={setTab}
      navItems={[
        {
          id: 'own',
          label: 'Laporan Saya',
          count: own.length,
          icon: <FileText className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'watched',
          label: 'Laporan Dipantau',
          count: watched.length,
          icon: <BookmarkCheck className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
      headerAction={
        <Button variant="primary" onClick={() => navigate('/lapor')}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Buat Laporan Baru</span>
        </Button>
      }
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Priority Escrow Confirmation Banner */}
        {pendingSignOffTickets.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
                <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <div className="font-display text-base font-bold text-[#92400E]">
                  {pendingSignOffTickets.length} laporan menunggu keputusan konfirmasi Anda
                </div>
                <p className="text-sm text-[#78350F]">
                  Periksa bukti foto perbaikan sebelum batas waktu Escrow 72 jam berakhir.
                </p>
              </div>
            </div>
            <Button
              variant="emerald"
              onClick={() => navigate(`/tiket/${pendingSignOffTickets[0].ticketCode}`)}
            >
              Periksa Bukti Sekarang
            </Button>
          </div>
        )}

        {query.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : activeList.length === 0 ? (
          <div className="rounded-2xl border border-[#DDE5EE] bg-white">
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title={tab === 'own' ? 'Belum ada laporan dibuat' : 'Belum ada laporan yang dipantau'}
              description={
                tab === 'own'
                  ? 'Laporkan kerusakan fasilitas umum atau kendala layanan publik di Kabupaten Cilacap.'
                  : 'Dukung laporan warga lain di Peta Cilacap (+1 Dukung) untuk otomatis memantau progresnya di sini.'
              }
              action={
                <Button variant="primary" onClick={() => navigate(tab === 'own' ? '/lapor' : '/peta')}>
                  {tab === 'own' ? 'Buat Laporan Pertama' : 'Jelajahi Peta Cilacap'}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[#DDE5EE] overflow-clip rounded-2xl border border-[#DDE5EE] bg-white">
            {activeList.map((report) => {
              const thumb =
                report.photos.find((p) => p.type === 'BEFORE')?.url ?? '/images/road-sadabumi.jpg';
              const awaitingSignOff =
                tab === 'own' && report.status === 'PENDING_CITIZEN_SIGN_OFF';
              return (
                <div
                  key={report.id}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center hover:bg-[#F4F7FA]/70 transition-colors"
                >
                  <div className="flex min-w-0 gap-4">
                    <img
                      src={thumb}
                      alt={report.title}
                      className="block h-20 w-26 shrink-0 rounded-xl border border-[#DDE5EE] object-cover"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-bold text-[#475569]">
                          {report.ticketCode}
                        </span>
                        <StatusIndicator status={report.status} compact />
                        {report.isSecret && <RiskFlag kind="secret" label="Rahasia" />}
                      </div>
                      <Link
                        to={`/tiket/${report.ticketCode}`}
                        className="block truncate font-display text-base font-bold text-[#112B44] hover:text-[#077A57] no-underline transition-colors"
                      >
                        {report.title}
                      </Link>
                      <SlaCountdown report={report} serverTime={serverTime} compact />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {awaitingSignOff ? (
                      <Button
                        variant="emerald"
                        onClick={() => navigate(`/tiket/${report.ticketCode}`)}
                      >
                        Konfirmasi Penyelesaian
                      </Button>
                    ) : (
                      <Link
                        to={`/tiket/${report.ticketCode}`}
                        className="inline-flex min-h-[42px] items-center rounded-lg border border-[#7B8FA6] bg-white px-4 text-sm font-semibold text-[#112B44] hover:bg-[#F4F7FA] no-underline"
                      >
                        Lihat Detail
                      </Link>
                    )}
                    {tab === 'watched' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => unwatchMut.mutate(report.id)}
                      >
                        <EyeOff className="h-4 w-4" />
                        <span>Berhenti Pantau</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
