import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Scale,
  SlidersHorizontal,
  Wrench,
  XCircle,
} from 'lucide-react';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ReportsTable } from '@/components/tickets/ReportsTable';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { TableActionButton } from '@/components/tickets/TableActionButtons';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { TabsBar } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { REJECTION_REASONS } from '@/config/statuses';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type Report, type TicketStatus } from '@/types/pastara';

type AdminNavTab =
  | 'dashboard'
  | 'all'
  | 'verify'
  | 'progress'
  | 'apbd'
  | 'signoff'
  | 'disputed'
  | 'closed'
  | 'rejected';

type DispositionAction = 'track1' | 'apbd' | 'reroute' | 'reject';

const TAB_STATUS_MAP: Partial<Record<AdminNavTab, TicketStatus[]>> = {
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

  const [navTab, setNavTab] = useState<AdminNavTab>('dashboard');
  const [managedReportId, setManagedReportId] = useState<string | null>(null);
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

  const allReports = useMemo(() => wsQuery.data?.reports ?? [], [wsQuery.data?.reports]);
  const officers = useMemo(() => wsQuery.data?.officers ?? [], [wsQuery.data?.officers]);
  const unit = wsQuery.data?.unit;
  const serverTime = wsQuery.data?.serverTime ?? new Date().toISOString();
  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];
  const otherUnits = (masterQuery.data?.units ?? []).filter((u) => u.isActive && u.id !== unit?.id);

  const activeReport: Report | null = useMemo(
    () => (managedReportId ? allReports.find((r) => r.id === managedReportId) ?? null : null),
    [allReports, managedReportId],
  );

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
      notify(`Laporan ${r.ticketCode} berhasil ditugaskan ke petugas lapangan.`, 'success');
      setAssignNote('');
      setManagedReportId(null);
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
      notify(`Laporan ${r.ticketCode} dijadwalkan masuk anggaran ${fiscalYear} (${quarter}).`, 'success');
      setRkaRef('');
      setApbdNotes('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal menjadwalkan anggaran.', 'error'),
  });

  const milestoneMut = useMutation({
    mutationFn: () =>
      pastaraService.adminUpdateMilestone({
        reportId: activeReport!.id,
        note: milestoneNote,
        documentName: milestoneDoc.trim() || null,
      }),
    onSuccess: () => {
      notify('Pembaruan progres anggaran tersimpan.', 'success');
      setMilestoneNote('');
      setMilestoneDoc('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal memperbarui progres.', 'error'),
  });

  const execMut = useMutation({
    mutationFn: () =>
      pastaraService.adminStartApbdExecution({
        reportId: activeReport!.id,
        targetDate: execDate,
        officerId: execOfficerId || officers[0]?.id || '',
      }),
    onSuccess: (r) => {
      notify(`Pengerjaan lapangan proyek anggaran ${r.ticketCode} dimulai.`, 'success');
      setExecDate('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal memulai pengerjaan.', 'error'),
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
      notify(`Laporan ${r.ticketCode} dialihkan ke dinas yang berwenang.`, 'success');
      setRerouteReason('');
      setManagedReportId(null);
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal mengalihkan dinas.', 'error'),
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
      notify(`Laporan ${r.ticketCode} ditandai Ditolak.`, 'info');
      setRejectNote('');
      setManagedReportId(null);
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
      notify('Petugas lapangan berhasil diganti.', 'success');
      setChangeReason('');
      invalidateAll();
    },
    onError: (err) => notify(err instanceof PastaraApiError ? err.message : 'Gagal mengganti petugas.', 'error'),
  });

  const countByTab = (t: AdminNavTab) => {
    const statuses = TAB_STATUS_MAP[t];
    if (!statuses) return allReports.length;
    return allReports.filter((r) => statuses.includes(r.status)).length;
  };

  const tabReports = useMemo(() => {
    if (navTab === 'all' || navTab === 'dashboard') return allReports;
    const statuses = TAB_STATUS_MAP[navTab] ?? [];
    return allReports.filter((r) => statuses.includes(r.status));
  }, [allReports, navTab]);

  const canManageStatus = (status: TicketStatus) =>
    status === 'ROUTED_TO_UNIT' ||
    status === 'IN_PROGRESS' ||
    status === 'REOPENED_BY_AUDIT' ||
    status === 'BUDGET_SCHEDULED';

  const openManage = (r: Report) => {
    setManagedReportId(r.id);
    setActionTab('track1');
  };

  return (
    <WorkspaceShell
      roleBadge="ADMIN UNIT DINAS"
      unitLabel={unit?.name ?? 'Unit Kerja'}
      workspaceTitle={`Kotak Masuk ${unit?.name ?? 'Unit Kerja'}`}
      workspaceSubtitle="Kelola laporan yang masuk ke dinas Anda, tugaskan petugas lapangan, atau jadwalkan proyek ke anggaran tahun depan."
      escrowNotice="Admin Unit tidak dapat menutup laporan secara sepihak. Laporan hanya selesai setelah dikonfirmasi warga atau diputus Inspektorat."
      activeNav={navTab}
      onSelectNav={(t) => setNavTab(t)}
      navItems={[
        {
          id: 'dashboard',
          group: 'Ringkasan',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'all',
          group: 'Daftar Laporan',
          label: 'Semua Tiket',
          count: allReports.length,
          icon: <ListChecks className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'verify',
          group: 'Antrean Kerja',
          label: 'Belum Dikerjakan',
          count: countByTab('verify'),
          icon: <Inbox className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'progress',
          group: 'Antrean Kerja',
          label: 'Sedang Dikerjakan',
          count: countByTab('progress'),
          icon: <Wrench className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'apbd',
          group: 'Antrean Kerja',
          label: 'Masuk Anggaran',
          count: countByTab('apbd'),
          icon: <CalendarClock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'signoff',
          group: 'Pantauan',
          label: 'Konfirmasi Warga',
          count: countByTab('signoff'),
          icon: <Clock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'disputed',
          group: 'Pantauan',
          label: 'Perlu Diperiksa',
          count: countByTab('disputed'),
          alert: true,
          icon: <Scale className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'closed',
          group: 'Arsip',
          label: 'Sudah Selesai',
          count: countByTab('closed'),
          icon: <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'rejected',
          group: 'Arsip',
          label: 'Ditolak',
          count: countByTab('rejected'),
          icon: <XCircle className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      {wsQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : navTab === 'dashboard' ? (
        <RoleDashboardOverview
          reports={allReports}
          categories={categories}
          heading={`Dashboard ${unit?.name ?? 'Unit Kerja'}`}
          subheading="Grafik jumlah laporan per kategori dan peta warna status di wilayah penanganan unit Anda."
          actionSlot={
            <Button variant="primary" onClick={() => setNavTab('verify')}>
              Tinjau Laporan Masuk ({countByTab('verify')})
            </Button>
          }
          onSelectMapReport={(r) => {
            if (canManageStatus(r.status)) openManage(r);
          }}
        />
      ) : (
        <ReportsTable
          reports={tabReports}
          categories={categories}
          districts={districts}
          villages={villages}
          showStatusFilter={navTab === 'all'}
          selectedReportId={managedReportId}
          emptyMessage="Tidak ada laporan pada kategori ini."
          renderRowAction={(report) =>
            canManageStatus(report.status) ? (
              <TableActionButton
                intent="navy"
                icon={
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 shrink-0 text-[#93C5FD] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                }
                onClick={() => openManage(report)}
              >
                Kelola
              </TableActionButton>
            ) : null
          }
        />
      )}

      {/* Disposition modal: no direct Close/Selesai button per BR-001 */}
      <ModalDialog
        open={Boolean(activeReport)}
        onClose={() => setManagedReportId(null)}
        title={activeReport ? `Kelola Laporan ${activeReport.ticketCode}` : 'Kelola Laporan'}
        className="max-w-3xl"
      >
        {activeReport && (
          <div className="space-y-5 text-[15px]">
            <div className="rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusIndicator status={activeReport.status} />
                <SlaCountdown report={activeReport} serverTime={serverTime} compact />
              </div>
              <h3 className="text-[17px] font-bold text-[#112B44]">{activeReport.title}</h3>
              <p className="text-[14px] text-[#425466]">{activeReport.descriptionSanitized}</p>
            </div>

            {activeReport.status === 'ROUTED_TO_UNIT' && (
              <div className="space-y-4">
                <TabsBar
                  ariaLabel="Pilihan tindakan laporan"
                  value={actionTab}
                  onChange={setActionTab}
                  items={[
                    { id: 'track1', label: 'Tugaskan Petugas' },
                    { id: 'apbd', label: 'Masuk Anggaran' },
                    { id: 'reroute', label: 'Alihkan Dinas' },
                    { id: 'reject', label: 'Tolak Laporan' },
                  ]}
                />

                {actionTab === 'track1' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="adm-officer" className="mb-1.5 block font-semibold text-[#112B44]">
                        Pilih Petugas Lapangan
                      </label>
                      <Select
                        id="adm-officer"
                        value={officerId || officers[0]?.id || ''}
                        onChange={(e) => setOfficerId(e.target.value)}
                      >
                        {officers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="adm-note" className="mb-1.5 block font-semibold text-[#112B44]">
                        Instruksi Kerja (opsional)
                      </label>
                      <Textarea
                        id="adm-note"
                        rows={2}
                        value={assignNote}
                        onChange={(e) => setAssignNote(e.target.value)}
                        placeholder="Contoh: Prioritaskan perbaikan hari ini..."
                      />
                    </div>
                    <Button
                      variant="emerald"
                      isLoading={track1Mut.isPending}
                      onClick={() => track1Mut.mutate()}
                    >
                      Tugaskan Petugas Sekarang
                    </Button>
                  </div>
                )}

                {actionTab === 'apbd' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="apbd-year" className="mb-1.5 block font-semibold text-[#112B44]">
                          Tahun Anggaran
                        </label>
                        <Select
                          id="apbd-year"
                          value={fiscalYear}
                          onChange={(e) => setFiscalYear(Number(e.target.value))}
                        >
                          <option value={2027}>2027</option>
                          <option value={2028}>2028</option>
                        </Select>
                      </div>
                      <div>
                        <label htmlFor="apbd-q" className="mb-1.5 block font-semibold text-[#112B44]">
                          Target Pelaksanaan
                        </label>
                        <Select
                          id="apbd-q"
                          value={quarter}
                          onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
                        >
                          <option value="Q1">Triwulan 1 (Jan–Mar)</option>
                          <option value="Q2">Triwulan 2 (Apr–Jun)</option>
                          <option value="Q3">Triwulan 3 (Jul–Sep)</option>
                          <option value="Q4">Triwulan 4 (Okt–Des)</option>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="apbd-ref" className="mb-1.5 block font-semibold text-[#112B44]">
                          Nomor Dokumen Usulan
                        </label>
                        <Input
                          id="apbd-ref"
                          value={rkaRef}
                          onChange={(e) => setRkaRef(e.target.value)}
                          placeholder="RKA/DPUPR/2027/041"
                        />
                      </div>
                      <div>
                        <label htmlFor="apbd-est" className="mb-1.5 block font-semibold text-[#112B44]">
                          Perkiraan Biaya (Rp, opsional)
                        </label>
                        <Input
                          id="apbd-est"
                          type="number"
                          value={estBudget}
                          onChange={(e) => setEstBudget(e.target.value)}
                          placeholder="350000000"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="apbd-notes" className="mb-1.5 block font-semibold text-[#112B44]">
                        Penjelasan untuk Warga (minimal 20 karakter)
                      </label>
                      <Textarea
                        id="apbd-notes"
                        rows={3}
                        value={apbdNotes}
                        onChange={(e) => setApbdNotes(e.target.value)}
                        placeholder="Jelaskan alasan perbaikan harus melalui anggaran tahun depan..."
                      />
                    </div>
                    <Button
                      variant="primary"
                      disabled={!rkaRef.trim() || apbdNotes.trim().length < 20}
                      isLoading={apbdMut.isPending}
                      onClick={() => apbdMut.mutate()}
                    >
                      Simpan ke Jadwal Anggaran
                    </Button>
                  </div>
                )}

                {actionTab === 'reroute' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="rr-unit" className="mb-1.5 block font-semibold text-[#112B44]">
                        Dinas Tujuan Baru
                      </label>
                      <Select
                        id="rr-unit"
                        value={rerouteUnitId}
                        onChange={(e) => setRerouteUnitId(e.target.value)}
                      >
                        <option value="">-- Pilih dinas berwenang --</option>
                        {otherUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="rr-cat" className="mb-1.5 block font-semibold text-[#112B44]">
                        Ubah Kategori (opsional)
                      </label>
                      <Select
                        id="rr-cat"
                        value={rerouteCategoryId}
                        onChange={(e) => setRerouteCategoryId(e.target.value)}
                      >
                        <option value="">Tetap seperti sebelumnya</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor="rr-reason" className="mb-1.5 block font-semibold text-[#112B44]">
                        Alasan Pengalihan (minimal 10 karakter)
                      </label>
                      <Textarea
                        id="rr-reason"
                        rows={2}
                        value={rerouteReason}
                        onChange={(e) => setRerouteReason(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="primary"
                      disabled={!rerouteUnitId || rerouteReason.trim().length < 10}
                      isLoading={rerouteMut.isPending}
                      onClick={() => rerouteMut.mutate()}
                    >
                      Alihkan Laporan
                    </Button>
                  </div>
                )}

                {actionTab === 'reject' && (
                  <div className="space-y-4">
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
                        Penjelasan untuk Warga (minimal 20 karakter)
                      </label>
                      <Textarea
                        id="rj-note"
                        rows={3}
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="danger"
                      disabled={rejectNote.trim().length < 20}
                      onClick={() => setConfirmRejectOpen(true)}
                    >
                      Tolak Laporan
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(activeReport.status === 'IN_PROGRESS' ||
              activeReport.status === 'REOPENED_BY_AUDIT') && (
              <div className="space-y-4">
                <h4 className="font-bold text-[#112B44]">Ganti Petugas Lapangan</h4>
                <Select
                  value={newOfficerId}
                  onChange={(e) => setNewOfficerId(e.target.value)}
                  aria-label="Pilih petugas pengganti"
                >
                  <option value="">-- Pilih petugas pengganti --</option>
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
                  placeholder="Alasan penggantian petugas (minimal 5 karakter)"
                />
                <Button
                  variant="primary"
                  disabled={!newOfficerId || changeReason.trim().length < 5}
                  isLoading={changeOfficerMut.isPending}
                  onClick={() => changeOfficerMut.mutate()}
                >
                  Simpan Penggantian Petugas
                </Button>
              </div>
            )}

            {activeReport.status === 'BUDGET_SCHEDULED' && (
              <div className="space-y-5">
                <div className="space-y-3 border-b border-[#E8EDF3] pb-5">
                  <h4 className="font-bold text-[#112B44]">Tambah Catatan Progres Anggaran</h4>
                  <Textarea
                    rows={2}
                    value={milestoneNote}
                    onChange={(e) => setMilestoneNote(e.target.value)}
                    placeholder="Contoh: Usulan sudah disetujui dalam rapat pembahasan anggaran..."
                  />
                  <Input
                    value={milestoneDoc}
                    onChange={(e) => setMilestoneDoc(e.target.value)}
                    placeholder="Nama dokumen pendukung (opsional)"
                  />
                  <Button
                    variant="outline"
                    disabled={milestoneNote.trim().length < 10}
                    isLoading={milestoneMut.isPending}
                    onClick={() => milestoneMut.mutate()}
                  >
                    Simpan Pembaruan
                  </Button>
                </div>

                <div className="space-y-3">
                  <h4 className="font-bold text-[#112B44]">Mulai Pengerjaan di Lapangan</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      type="date"
                      value={execDate}
                      onChange={(e) => setExecDate(e.target.value)}
                      aria-label="Target tanggal selesai"
                    />
                    <Select
                      value={execOfficerId || officers[0]?.id || ''}
                      onChange={(e) => setExecOfficerId(e.target.value)}
                      aria-label="Petugas penanggung jawab"
                    >
                      {officers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    variant="emerald"
                    disabled={!execDate}
                    isLoading={execMut.isPending}
                    onClick={() => execMut.mutate()}
                  >
                    Mulai Pengerjaan Proyek
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={confirmRejectOpen}
        onClose={() => setConfirmRejectOpen(false)}
        title="Konfirmasi Penolakan Laporan"
      >
        <div className="space-y-4 text-[15px]">
          <p className="text-[#425466]">
            Apakah Anda yakin menolak laporan ini? Alasan penolakan akan ditampilkan kepada pelapor.
          </p>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setConfirmRejectOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              isLoading={rejectMut.isPending}
              onClick={() => rejectMut.mutate()}
            >
              Ya, Tolak Laporan
            </Button>
          </div>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
