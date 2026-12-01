import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  Scale,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState, TabsBar } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { REJECTION_REASONS } from '@/config/statuses';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type TicketStatus } from '@/types/pastara';

type AdminQueueTab =
  | 'verify'
  | 'progress'
  | 'apbd'
  | 'signoff'
  | 'disputed'
  | 'closed'
  | 'rejected';

type DispositionAction = 'track1' | 'apbd' | 'reroute' | 'reject';

const TAB_STATUS_MAP: Record<AdminQueueTab, TicketStatus[]> = {
  verify: ['ROUTED_TO_UNIT'],
  progress: ['IN_PROGRESS', 'REOPENED_BY_AUDIT'],
  apbd: ['BUDGET_SCHEDULED'],
  signoff: ['PENDING_CITIZEN_SIGN_OFF'],
  disputed: ['DISPUTED'],
  closed: ['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'],
  rejected: ['REJECTED'],
};

/**
 * Admin Unit Verification & Dual-Track Disposition Workspace (M04: FR-016..FR-024).
 * Strictly enforces Escrow Guard (BR-001): ZERO "Selesai/Tutup" button anywhere.
 */
export default function AdminUnitPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [queueTab, setQueueTab] = useState<AdminQueueTab>('verify');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionTab, setActionTab] = useState<DispositionAction>('track1');

  const [officerId, setOfficerId] = useState('');
  const [assignNote, setAssignNote] = useState('');

  const [fiscalYear, setFiscalYear] = useState(2027);
  const [rkaRef, setRkaRef] = useState('');
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q2');
  const [estBudget, setEstBudget] = useState('');
  const [apbdNotes, setApbdNotes] = useState('');

  const [milestoneNote, setMilestoneNote] = useState('');
  const [milestoneDoc, setMilestoneDoc] = useState('');
  const [execDate, setExecDate] = useState('');
  const [execOfficerId, setExecOfficerId] = useState('');

  const [rerouteUnitId, setRerouteUnitId] = useState('');
  const [rerouteCategoryId, setRerouteCategoryId] = useState('');
  const [rerouteReason, setRerouteReason] = useState('');
  const [rejectCode, setRejectCode] = useState<string>(REJECTION_REASONS[0].code);
  const [rejectNote, setRejectNote] = useState('');
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);

  const [newOfficerId, setNewOfficerId] = useState('');
  const [changeReason, setChangeReason] = useState('');

  const wsQuery = useQuery({
    queryKey: ['admin-workspace'],
    queryFn: () => pastaraService.getAdminUnitWorkspace(),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-workspace'] });
    void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const track1Mut = useMutation({
    mutationFn: () =>
      pastaraService.adminAssignTrack1({
        reportId: activeReport!.id,
        officerId: officerId || officers[0]?.id || '',
        note: assignNote,
      }),
    onSuccess: (r) => {
      notify(`Tiket ${r.ticketCode} ditugaskan ke petugas. Timer SLA dimulai.`, 'success');
      setAssignNote('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal menugaskan.', 'error'),
  });

  const apbdMut = useMutation({
    mutationFn: () =>
      pastaraService.adminScheduleApbd({
        reportId: activeReport!.id,
        fiscalYear,
        proposalRefNumber: rkaRef,
        targetQuarter: quarter,
        estimatedBudget: estBudget ? Number(estBudget) : null,
        notes: apbdNotes,
      }),
    onSuccess: (r) => {
      notify(`Tiket ${r.ticketCode} masuk status Terjadwal APBD ${fiscalYear} (${quarter}).`, 'success');
      setRkaRef('');
      setApbdNotes('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal menjadwalkan APBD.', 'error'),
  });

  const milestoneMut = useMutation({
    mutationFn: () =>
      pastaraService.adminUpdateMilestone({
        reportId: activeReport!.id,
        note: milestoneNote,
        documentName: milestoneDoc.trim() || null,
      }),
    onSuccess: () => {
      notify('Pembaruan milestone APBD tersimpan dan tampil pada detail publik.', 'success');
      setMilestoneNote('');
      setMilestoneDoc('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui milestone.', 'error'),
  });

  const execMut = useMutation({
    mutationFn: () =>
      pastaraService.adminStartApbdExecution({
        reportId: activeReport!.id,
        targetDate: execDate,
        officerId: execOfficerId || officers[0]?.id || '',
      }),
    onSuccess: (r) => {
      notify(`Eksekusi fisik proyek APBD ${r.ticketCode} dimulai!`, 'success');
      setExecDate('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal memulai eksekusi.', 'error'),
  });

  const rerouteMut = useMutation({
    mutationFn: () =>
      pastaraService.adminReroute({
        reportId: activeReport!.id,
        targetUnitId: rerouteUnitId,
        newCategoryId: rerouteCategoryId || undefined,
        reason: rerouteReason,
      }),
    onSuccess: (r) => {
      notify(`Tiket ${r.ticketCode} berhasil dialihkan ke unit berwenang.`, 'success');
      setRerouteReason('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal mengalihkan unit.', 'error'),
  });

  const rejectMut = useMutation({
    mutationFn: () =>
      pastaraService.adminReject({
        reportId: activeReport!.id,
        reasonCode: rejectCode,
        explanation: rejectNote,
      }),
    onSuccess: (r) => {
      setConfirmRejectOpen(false);
      notify(`Tiket ${r.ticketCode} ditandai Ditolak.`, 'info');
      setRejectNote('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal menolak laporan.', 'error'),
  });

  const changeOfficerMut = useMutation({
    mutationFn: () =>
      pastaraService.adminChangeOfficer({
        reportId: activeReport!.id,
        newOfficerId,
        reason: changeReason,
      }),
    onSuccess: () => {
      notify('Petugas lapangan berhasil diganti tanpa mengubah SLA.', 'success');
      setChangeReason('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal mengganti petugas.', 'error'),
  });

  const allReports = useMemo(() => wsQuery.data?.reports ?? [], [wsQuery.data?.reports]);
  const officers = useMemo(() => wsQuery.data?.officers ?? [], [wsQuery.data?.officers]);
  const unit = wsQuery.data?.unit;
  const serverTime = wsQuery.data?.serverTime ?? new Date().toISOString();
  const otherUnits = (masterQuery.data?.units ?? []).filter((u) => u.isActive && u.id !== unit?.id);
  const categories = masterQuery.data?.categories ?? [];

  const tabReports = useMemo(
    () => allReports.filter((r) => TAB_STATUS_MAP[queueTab].includes(r.status)),
    [allReports, queueTab],
  );

  const activeReport = tabReports.find((r) => r.id === selectedId) ?? tabReports[0] ?? null;

  const countByTab = (t: AdminQueueTab) =>
    allReports.filter((r) => TAB_STATUS_MAP[t].includes(r.status)).length;

  const overdueCount = allReports.filter((r) => r.isSlaOverdue || r.isMilestoneOverdue).length;

  const workloadChart = useMemo(() => {
    return officers.map((o) => ({
      name: o.name.replace('Tim ', ''),
      aktif: allReports.filter(
        (r) =>
          r.assignedOfficerId === o.id &&
          (r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT'),
      ).length,
      escrow: allReports.filter(
        (r) => r.assignedOfficerId === o.id && r.status === 'PENDING_CITIZEN_SIGN_OFF',
      ).length,
    }));
  }, [officers, allReports]);

  return (
    <WorkspaceShell
      roleBadge="ADMIN UNIT OPD"
      unitLabel={unit?.name ?? 'Unit Kerja'}
      workspaceTitle={`Kotak Masuk ${unit?.name ?? 'Unit Kerja'}`}
      workspaceSubtitle="Verifikasi laporan masuk, tentukan Jalur 1 Operasional atau Jalur 2 APBD, dan kendalikan beban petugas lapangan."
      escrowNotice="Penutupan tiket dinonaktifkan untuk Admin Unit. Hanya warga pelapor atau putusan audit Inspektorat yang dapat menutup tiket."
      activeNav={queueTab}
      onSelectNav={(t) => {
        setQueueTab(t);
        setSelectedId(null);
      }}
      navItems={[
        {
          id: 'verify',
          label: 'Menunggu Verifikasi',
          count: countByTab('verify'),
          icon: <Inbox className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'progress',
          label: 'Dalam Pengerjaan',
          count: countByTab('progress'),
          icon: <Wrench className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'apbd',
          label: 'Terjadwal APBD',
          count: countByTab('apbd'),
          icon: <CalendarClock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'signoff',
          label: 'Menunggu Konfirmasi',
          count: countByTab('signoff'),
          icon: <Clock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'disputed',
          label: 'Sengketa',
          count: countByTab('disputed'),
          alert: true,
          icon: <Scale className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'closed',
          label: 'Tuntas / Arsip',
          count: countByTab('closed'),
          icon: <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'rejected',
          label: 'Ditolak',
          count: countByTab('rejected'),
          icon: <XCircle className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      <div className="space-y-6">
        {/* Operational Pulse + Officer Workload Mini Chart */}
        {!wsQuery.isLoading && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="grid grid-cols-3 divide-x divide-[#DDE5EE] overflow-clip rounded-2xl border border-[#DDE5EE] bg-white lg:col-span-6 tabular-nums">
              <div className="p-4">
                <div className="text-xs font-semibold text-[#64748B]">Perlu Verifikasi</div>
                <div className="mt-1 font-display text-2xl font-extrabold text-[#112B44]">
                  {countByTab('verify')}
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs font-semibold text-[#64748B]">Terlambat SLA / APBD</div>
                <div className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold text-[#991B1B]">
                  {overdueCount > 0 && <AlertTriangle className="h-5 w-5" strokeWidth={2} />}
                  <span>{overdueCount}</span>
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs font-semibold text-[#64748B]">Terjadwal APBD</div>
                <div className="mt-1 font-display text-2xl font-extrabold text-[#1E40AF]">
                  {countByTab('apbd')}
                </div>
              </div>
            </div>

            {workloadChart.length > 0 && (
              <div className="rounded-2xl border border-[#DDE5EE] bg-white px-5 py-3.5 lg:col-span-6">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[#475569]">
                  <span>Distribusi Beban Petugas ({unit?.code})</span>
                  <span className="font-mono text-[#64748B]">Aktif vs Escrow</span>
                </div>
                <div className="h-20 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={workloadChart} layout="vertical" margin={{ left: 0, right: 12 }}>
                      <XAxis type="number" hide allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={126}
                        tick={{ fill: '#112B44', fontSize: 12, fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip />
                      <Bar dataKey="aktif" name="Dalam Pengerjaan" stackId="a" fill="#112B44" barSize={12} />
                      <Bar dataKey="escrow" name="Escrow Warga" stackId="a" fill="#0D986E" barSize={12} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Split-Pane Inbox */}
        {wsQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : tabReports.length === 0 ? (
          <div className="rounded-2xl border border-[#DDE5EE] bg-white">
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="Antrean kosong"
              description="Tidak ada tiket pada kategori status ini untuk unit kerja Anda."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 overflow-clip rounded-2xl border border-[#DDE5EE] bg-white lg:grid-cols-12">
            {/* Ticket List Rail */}
            <aside className="stable-scroll max-h-[680px] divide-y divide-[#DDE5EE] border-b border-[#DDE5EE] lg:col-span-4 lg:border-r lg:border-b-0">
              {tabReports.map((r) => {
                const selected = activeReport?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full border-0 p-4 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-l-[3px] border-l-[#0D986E] bg-[#ECFDF5]/65'
                        : 'bg-white hover:bg-[#F4F7FA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#475569]">{r.ticketCode}</span>
                      {r.isSecret ? (
                        <RiskFlag kind="secret" label="Rahasia" />
                      ) : (
                        <span className="font-mono text-[#64748B] tabular-nums">
                          {r.upvoteCount} dukungan
                        </span>
                      )}
                    </div>
                    <div className="mt-1 line-clamp-2 font-display text-sm font-bold text-[#112B44]">
                      {r.title}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span className="truncate">{r.addressHint}</span>
                      <SlaCountdown report={r} serverTime={serverTime} compact />
                    </div>
                  </button>
                );
              })}
            </aside>

            {/* Right Action Workspace */}
            {activeReport && (
              <section className="space-y-6 p-5 sm:p-7 lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DDE5EE] pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#475569]">
                        {activeReport.ticketCode}
                      </span>
                      <StatusIndicator status={activeReport.status} />
                      {activeReport.isSecret && <RiskFlag kind="secret" label="Pelapor Rahasia" />}
                    </div>
                    <h2 className="font-display text-xl font-extrabold text-[#112B44]">
                      {activeReport.title}
                    </h2>
                    <p className="text-sm text-[#475569]">
                      Pelapor: <strong className="text-[#112B44]">{activeReport.reporterName}</strong> ·{' '}
                      {activeReport.addressHint}
                    </p>
                  </div>
                  <Link
                    to={`/tiket/${activeReport.ticketCode}`}
                    className="inline-flex min-h-[38px] items-center rounded-lg border border-[#DDE5EE] bg-[#F4F7FA] px-3.5 text-xs font-semibold text-[#077A57] hover:bg-[#EBF1F6] no-underline"
                  >
                    Buka halaman penuh
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                  <img
                    src={
                      activeReport.photos.find((p) => p.type === 'BEFORE')?.url ??
                      '/images/road-sadabumi.jpg'
                    }
                    alt={activeReport.title}
                    className="block h-48 w-full rounded-xl border border-[#DDE5EE] object-cover sm:col-span-5"
                  />
                  <div className="space-y-3 sm:col-span-7">
                    <p className="text-sm leading-relaxed text-[#112B44]">
                      {activeReport.descriptionSanitized}
                    </p>
                    <SlaCountdown report={activeReport} serverTime={serverTime} />
                  </div>
                </div>

                {/* ROUTED_TO_UNIT: 4 Legal Dispositions ONLY (NO Close button per BR-001!) */}
                {activeReport.status === 'ROUTED_TO_UNIT' && (
                  <div className="space-y-4 border-t border-[#DDE5EE] pt-5">
                    <TabsBar
                      ariaLabel="Pilihan tindakan disposisi"
                      value={actionTab}
                      onChange={setActionTab}
                      items={[
                        { id: 'track1', label: 'Tugaskan Petugas' },
                        { id: 'apbd', label: 'Terjadwal APBD' },
                        { id: 'reroute', label: 'Alihkan Unit' },
                        { id: 'reject', label: 'Tolak Laporan' },
                      ]}
                    />

                    {actionTab === 'track1' && (
                      <div className="space-y-4 text-sm">
                        {officers.length === 0 ? (
                          <p className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3.5 text-[#92400E]">
                            Belum ada petugas aktif di unit Anda. Hubungi Super Admin.
                          </p>
                        ) : (
                          <>
                            <div>
                              <label htmlFor="t1-officer" className="mb-1.5 block font-semibold text-[#112B44]">
                                Pilih Petugas Lapangan ({unit?.name})
                              </label>
                              <Select
                                id="t1-officer"
                                value={officerId || officers[0]?.id}
                                onChange={(e) => setOfficerId(e.target.value)}
                              >
                                {officers.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.name} ({o.email})
                                  </option>
                                ))}
                              </Select>
                            </div>
                            <div>
                              <label htmlFor="t1-note" className="mb-1.5 block font-semibold text-[#112B44]">
                                Catatan Instruksi (opsional)
                              </label>
                              <Textarea
                                id="t1-note"
                                rows={2}
                                value={assignNote}
                                onChange={(e) => setAssignNote(e.target.value)}
                                placeholder="Instruksi teknis singkat untuk petugas lapangan..."
                              />
                            </div>
                            <div className="flex justify-end">
                              <Button
                                variant="primary"
                                isLoading={track1Mut.isPending}
                                onClick={() => track1Mut.mutate()}
                              >
                                Setujui &amp; Mulai SLA ({activeReport.slaHours} Jam)
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {actionTab === 'apbd' && (
                      <div className="space-y-4 text-sm">
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                          <div>
                            <label htmlFor="apbd-year" className="mb-1.5 block font-semibold text-[#112B44]">
                              Tahun Anggaran
                            </label>
                            <Input
                              id="apbd-year"
                              type="number"
                              min={2026}
                              value={fiscalYear}
                              onChange={(e) => setFiscalYear(Number(e.target.value))}
                              className="font-mono"
                            />
                          </div>
                          <div>
                            <label htmlFor="apbd-rka" className="mb-1.5 block font-semibold text-[#112B44]">
                              Nomor Usulan / RKA *
                            </label>
                            <Input
                              id="apbd-rka"
                              value={rkaRef}
                              onChange={(e) => setRkaRef(e.target.value)}
                              placeholder="RKA-DPUPR-2027/084"
                              className="font-mono"
                            />
                          </div>
                          <div>
                            <label htmlFor="apbd-qtr" className="mb-1.5 block font-semibold text-[#112B44]">
                              Target Triwulan
                            </label>
                            <Select
                              id="apbd-qtr"
                              value={quarter}
                              onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
                            >
                              <option value="Q1">Q1 (Jan–Mar)</option>
                              <option value="Q2">Q2 (Apr–Jun)</option>
                              <option value="Q3">Q3 (Jul–Sep)</option>
                              <option value="Q4">Q4 (Okt–Des)</option>
                            </Select>
                          </div>
                        </div>
                        <div>
                          <label htmlFor="apbd-budget" className="mb-1.5 block font-semibold text-[#112B44]">
                            Estimasi Anggaran Rp (opsional)
                          </label>
                          <Input
                            id="apbd-budget"
                            type="number"
                            min={0}
                            value={estBudget}
                            onChange={(e) => setEstBudget(e.target.value)}
                            placeholder="Contoh: 1500000000"
                            className="font-mono"
                          />
                        </div>
                        <div>
                          <label htmlFor="apbd-notes" className="mb-1.5 block font-semibold text-[#112B44]">
                            Catatan Komitmen Publik (min. 20 karakter) *
                          </label>
                          <Textarea
                            id="apbd-notes"
                            rows={2}
                            value={apbdNotes}
                            onChange={(e) => setApbdNotes(e.target.value)}
                            placeholder="Jelaskan lingkup pekerjaan yang diusulkan ke APBD..."
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[#64748B]">
                            Dokumen bukti usulan wajib diunggah paling lambat 7 hari kerja.
                          </span>
                          <Button
                            variant="apbd"
                            disabled={!rkaRef.trim() || apbdNotes.trim().length < 20}
                            isLoading={apbdMut.isPending}
                            onClick={() => apbdMut.mutate()}
                          >
                            Simpan sebagai Terjadwal APBD
                          </Button>
                        </div>
                      </div>
                    )}

                    {actionTab === 'reroute' && (
                      <div className="space-y-4 text-sm">
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                          <div>
                            <label htmlFor="rr-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                              Unit Kerja Tujuan
                            </label>
                            <Select
                              id="rr-unit"
                              value={rerouteUnitId}
                              onChange={(e) => setRerouteUnitId(e.target.value)}
                            >
                              <option value="">Pilih unit tujuan...</option>
                              {otherUnits.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div>
                            <label htmlFor="rr-cat" className="mb-1.5 block font-semibold text-[#112B44]">
                              Kategori Baru (opsional)
                            </label>
                            <Select
                              id="rr-cat"
                              value={rerouteCategoryId}
                              onChange={(e) => setRerouteCategoryId(e.target.value)}
                            >
                              <option value="">Pertahankan kategori saat ini</option>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({c.slaHours}j)
                                </option>
                              ))}
                            </Select>
                          </div>
                        </div>
                        <div>
                          <label htmlFor="rr-reason" className="mb-1.5 block font-semibold text-[#112B44]">
                            Alasan Pengalihan (min. 20 karakter)
                          </label>
                          <Textarea
                            id="rr-reason"
                            rows={2}
                            value={rerouteReason}
                            onChange={(e) => setRerouteReason(e.target.value)}
                            placeholder="Contoh: Jalan aspal antar-desa merupakan kewenangan DPUPR, bukan desa."
                          />
                        </div>
                        <div className="flex justify-end">
                          <Button
                            variant="primary"
                            disabled={!rerouteUnitId || rerouteReason.trim().length < 20}
                            isLoading={rerouteMut.isPending}
                            onClick={() => rerouteMut.mutate()}
                          >
                            Alihkan Unit Kerja
                          </Button>
                        </div>
                      </div>
                    )}

                    {actionTab === 'reject' && (
                      <div className="space-y-4 text-sm">
                        <div>
                          <label htmlFor="rj-code" className="mb-1.5 block font-semibold text-[#112B44]">
                            Alasan Penolakan
                          </label>
                          <Select
                            id="rj-code"
                            value={rejectCode}
                            onChange={(e) => setRejectCode(e.target.value)}
                          >
                            {REJECTION_REASONS.map((r) => (
                              <option key={r.code} value={r.code}>
                                {r.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div>
                          <label htmlFor="rj-note" className="mb-1.5 block font-semibold text-[#112B44]">
                            Penjelasan Resmi untuk Pelapor (min. 20 karakter)
                          </label>
                          <Textarea
                            id="rj-note"
                            rows={2}
                            value={rejectNote}
                            onChange={(e) => setRejectNote(e.target.value)}
                            placeholder="Tuliskan penjelasan objektif mengapa laporan ditolak..."
                          />
                        </div>
                        <div className="flex justify-end">
                          <Button
                            variant="dangerOutline"
                            disabled={rejectNote.trim().length < 20}
                            onClick={() => setConfirmRejectOpen(true)}
                          >
                            Tolak Laporan
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* BUDGET_SCHEDULED: Update Milestone & Start Execution */}
                {activeReport.status === 'BUDGET_SCHEDULED' && (
                  <div className="grid grid-cols-1 gap-5 border-t border-[#DDE5EE] pt-5 md:grid-cols-2 text-sm">
                    <div className="space-y-3">
                      <h3 className="font-display font-bold text-[#112B44]">Perbarui Milestone Triwulan</h3>
                      <Input
                        value={milestoneDoc}
                        onChange={(e) => setMilestoneDoc(e.target.value)}
                        placeholder="Nama dokumen bukti (mis. KUA_PPAS_2027.pdf)"
                      />
                      <Textarea
                        rows={2}
                        value={milestoneNote}
                        onChange={(e) => setMilestoneNote(e.target.value)}
                        placeholder="Catatan progres triwulan (min. 20 karakter)..."
                      />
                      <Button
                        variant="outline"
                        disabled={milestoneNote.trim().length < 20}
                        isLoading={milestoneMut.isPending}
                        onClick={() => milestoneMut.mutate()}
                      >
                        Simpan Pembaruan Milestone
                      </Button>
                    </div>

                    <div className="space-y-3 border-t border-[#DDE5EE] pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
                      <h3 className="font-display font-bold text-[#112B44]">Mulai Eksekusi Fisik Proyek</h3>
                      <div>
                        <label htmlFor="exec-date" className="mb-1.5 block text-xs font-semibold text-[#475569]">
                          Target Tanggal Selesai (23:59 WIB)
                        </label>
                        <Input
                          id="exec-date"
                          type="date"
                          value={execDate}
                          onChange={(e) => setExecDate(e.target.value)}
                        />
                      </div>
                      <Select
                        value={execOfficerId || officers[0]?.id || ''}
                        onChange={(e) => setExecOfficerId(e.target.value)}
                      >
                        {officers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </Select>
                      <Button
                        variant="primary"
                        disabled={!execDate || officers.length === 0}
                        isLoading={execMut.isPending}
                        onClick={() => execMut.mutate()}
                      >
                        Mulai Eksekusi Lapangan
                      </Button>
                    </div>
                  </div>
                )}

                {/* IN_PROGRESS / REOPENED_BY_AUDIT: Change Officer */}
                {(activeReport.status === 'IN_PROGRESS' ||
                  activeReport.status === 'REOPENED_BY_AUDIT') &&
                  officers.length > 1 && (
                    <div className="space-y-3 border-t border-[#DDE5EE] pt-5 text-sm">
                      <h3 className="font-display font-bold text-[#112B44]">
                        Ganti Petugas Lapangan (SLA Tetap)
                      </h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Select
                          value={newOfficerId}
                          onChange={(e) => setNewOfficerId(e.target.value)}
                        >
                          <option value="">Pilih petugas pengganti...</option>
                          {officers
                            .filter((o) => o.id !== activeReport.assignedOfficerId)
                            .map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.name}
                              </option>
                            ))}
                        </Select>
                        <Input
                          value={changeReason}
                          onChange={(e) => setChangeReason(e.target.value)}
                          placeholder="Alasan penggantian (min. 10 karakter)"
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!newOfficerId || changeReason.trim().length < 10}
                        isLoading={changeOfficerMut.isPending}
                        onClick={() => changeOfficerMut.mutate()}
                      >
                        Simpan Penggantian Petugas
                      </Button>
                    </div>
                  )}
              </section>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Dialog for Irreversible Rejection */}
      <ModalDialog
        open={confirmRejectOpen}
        onClose={() => setConfirmRejectOpen(false)}
        title="Konfirmasi Penolakan Laporan?"
        description="Status Ditolak bersifat final dan tidak dapat dibuka kembali. Pastikan penjelasan Anda jelas untuk pelapor."
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={() => setConfirmRejectOpen(false)}>
            Batal
          </Button>
          <Button variant="danger" isLoading={rejectMut.isPending} onClick={() => rejectMut.mutate()}>
            Ya, Tolak Laporan
          </Button>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
