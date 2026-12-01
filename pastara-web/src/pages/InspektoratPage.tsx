import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Clock,
  FileSearch,
  Scale,
} from 'lucide-react';
import { OpdBreakdownChart } from '@/components/charts/OpdBreakdownChart';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { Button } from '@/components/ui/Button';
import { Select, Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { formatWib } from '@/lib/sla';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError } from '@/types/pastara';

type InspectorTab = 'disputed' | 'overdue' | 'milestone' | 'all' | 'scorecard';

export default function InspektoratPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = useState<InspectorTab>('disputed');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [auditNotes, setAuditNotes] = useState('');
  const [reopenHours, setReopenHours] = useState<24 | 48 | 72>(48);
  const [confirmAction, setConfirmAction] = useState<'REOPEN' | 'CLOSE_VALID' | null>(null);

  const query = useQuery({
    queryKey: ['inspektorat-dashboard'],
    queryFn: () => pastaraService.getInspektoratDashboard(),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const ruleMut = useMutation({
    mutationFn: (decision: 'REOPEN' | 'CLOSE_VALID') =>
      pastaraService.inspektoratRuleDispute({
        reportId: activeReport!.id,
        decision,
        auditNotes,
        reopenHours: decision === 'REOPEN' ? reopenHours : undefined,
      }),
    onSuccess: (updated, decision) => {
      setConfirmAction(null);
      setAuditNotes('');
      notify(
        decision === 'REOPEN'
          ? `Putusan Kerjakan Ulang (${reopenHours}j) ditetapkan pada ${updated.ticketCode} dengan penalti keterlambatan.`
          : `Putusan Klaim Petugas Sah ditetapkan pada ${updated.ticketCode}.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['inspektorat-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menyimpan putusan.', 'error'),
  });

  const allReports = useMemo(() => query.data?.reports ?? [], [query.data?.reports]);
  const scorecards = useMemo(() => query.data?.scorecards ?? [], [query.data?.scorecards]);
  const serverTime = query.data?.serverTime ?? new Date().toISOString();
  const units = masterQuery.data?.units ?? [];
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? 'Unit Kerja';

  const disputedList = useMemo(() => allReports.filter((r) => r.status === 'DISPUTED'), [allReports]);
  const overdueList = useMemo(() => allReports.filter((r) => r.isSlaOverdue), [allReports]);
  const milestoneList = useMemo(() => allReports.filter((r) => r.isMilestoneOverdue), [allReports]);

  const activeList =
    tab === 'disputed'
      ? disputedList
      : tab === 'overdue'
        ? overdueList
        : tab === 'milestone'
          ? milestoneList
          : allReports;

  const activeReport = activeList.find((r) => r.id === selectedId) ?? activeList[0] ?? null;

  return (
    <WorkspaceShell
      roleBadge="AUDITOR INSPEKTORAT"
      unitLabel="Inspektorat Daerah Kab. Cilacap"
      workspaceTitle="Pengawasan & Sidang Sengketa"
      workspaceSubtitle="Awasi keterlambatan SLA, milestone APBD, seluruh laporan lintas OPD (termasuk pelapor Mode Rahasia), dan tetapkan putusan sengketa bukti secara objektif."
      escrowNotice="Setiap putusan audit dicatat permanen pada audit_logs dan langsung memengaruhi Skor Kepatuhan OPD."
      activeNav={tab}
      onSelectNav={(t) => {
        setTab(t);
        setSelectedId(null);
      }}
      navItems={[
        {
          id: 'disputed',
          label: 'Sidang Sengketa',
          count: disputedList.length,
          alert: true,
          icon: <Scale className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'overdue',
          label: 'Overdue SLA',
          count: overdueList.length,
          alert: true,
          icon: <Clock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'milestone',
          label: 'Milestone APBD Overdue',
          count: milestoneList.length,
          icon: <CalendarClock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'all',
          label: 'Seluruh Tiket (+Rahasia)',
          count: allReports.length,
          icon: <FileSearch className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'scorecard',
          label: 'Analitik & Rapor OPD',
          icon: <BarChart3 className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      {query.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : tab === 'scorecard' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#DDE5EE] bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-lg font-bold text-[#112B44]">
              Distribusi Kinerja &amp; Sengketa Lintas OPD
            </h2>
            <OpdBreakdownChart scorecards={scorecards} reports={allReports} height={310} />
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="insp-rapor-cap"
            className="table-wrapper rounded-2xl border border-[#DDE5EE] bg-white"
          >
            <table className="civic-table text-sm tabular-nums">
              <caption id="insp-rapor-cap" className="visually-hidden">
                Rapor Kepatuhan Internal Lintas OPD Inspektorat
              </caption>
              <thead>
                <tr className="text-[#475569]">
                  <th scope="col" className="border-b border-[#DDE5EE] px-5 py-3.5 text-left font-semibold">Unit Kerja</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">Valid</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">Overdue</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">Reopened</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">Ditolak</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-4 py-3.5 text-right font-semibold">Rahasia</th>
                  <th scope="col" className="border-b border-[#DDE5EE] px-5 py-3.5 text-right font-semibold">Skor Kepatuhan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE5EE]">
                {scorecards.map((row) => (
                  <tr key={row.unitId} className="hover:bg-[#F4F7FA]/80">
                    <th scope="row" className="px-5 py-3.5 font-semibold text-[#112B44]">{row.unitName}</th>
                    <td data-label="Valid" className="px-4 py-3.5 text-right font-mono">{row.validTickets}</td>
                    <td data-label="Overdue" className="px-4 py-3.5 text-right font-mono font-bold text-[#991B1B]">{row.overdueCount}</td>
                    <td data-label="Reopened" className="px-4 py-3.5 text-right font-mono font-bold text-[#9A3412]">{row.reopenedCount}</td>
                    <td data-label="Ditolak" className="px-4 py-3.5 text-right font-mono">{row.rejectedCount}</td>
                    <td data-label="Rahasia" className="px-4 py-3.5 text-right font-mono">{row.secretCount}</td>
                    <td data-label="Skor" className="px-5 py-3.5 text-right font-mono text-base font-extrabold text-[#112B44]">
                      {row.complianceScore ?? 'Belum ada data'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeList.length === 0 ? (
        <div className="rounded-2xl border border-[#DDE5EE] bg-white">
          <EmptyState
            icon={<Scale className="h-5 w-5" />}
            title="Tidak ada tiket pada kategori ini"
            description="Seluruh antrean pengawasan pada tab ini dalam kondisi bersih."
          />
        </div>
      ) : tab === 'disputed' && activeReport ? (
        /* 3-Photo Side-by-Side Dispute Tribunal + Interactive Comparison Slider */
        <div className="space-y-6 rounded-2xl border border-[#DDE5EE] bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DDE5EE] pb-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-[#112B44]">
                  {activeReport.ticketCode}
                </span>
                <StatusIndicator status={activeReport.status} />
                {activeReport.geotagWarning && <RiskFlag kind="geotag" label="Peringatan Geotag" />}
              </div>
              <h2 className="font-display text-xl font-extrabold text-[#112B44]">
                {activeReport.title}
              </h2>
              <p className="text-sm text-[#475569]">
                Unit: <strong className="text-[#112B44]">{unitName(activeReport.opdUnitId)}</strong> ·
                Pelapor:{' '}
                <strong className="text-[#112B44]">{activeReport.reporterName}</strong> (Akses Auditor)
              </p>
            </div>
            <Link
              to={`/tiket/${activeReport.ticketCode}`}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#DDE5EE] bg-[#F4F7FA] px-3.5 text-xs font-semibold text-[#077A57] hover:bg-[#EBF1F6] no-underline"
            >
              Lihat riwayat audit lengkap
            </Link>
          </div>

          {/* 3 Evidence Photos Side-by-Side */}
          {(() => {
            const before = activeReport.photos.find((p) => p.type === 'BEFORE');
            const after = [...activeReport.photos]
              .reverse()
              .find((p) => p.type === 'AFTER' && p.cycle === activeReport.currentCycle);
            const disputePhoto = [...activeReport.photos]
              .reverse()
              .find((p) => p.type === 'DISPUTE' && p.cycle === activeReport.currentCycle);
            const disputeRec = [...activeReport.disputes]
              .reverse()
              .find((d) => d.decision === 'PENDING');

            return (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-sm">
                  <figure className="m-0 space-y-2">
                    <img
                      src={before?.url ?? '/images/drain-sidareja.jpg'}
                      alt="Foto kondisi awal pelapor"
                      className="block aspect-[16/10] w-full rounded-xl border border-[#DDE5EE] object-cover"
                    />
                    <figcaption className="space-y-0.5">
                      <div className="font-display font-bold text-[#112B44]">
                        1. Bukti Awal (Before)
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {before ? formatWib(before.uploadedAt) : '—'} · {activeReport.addressHint}
                      </div>
                    </figcaption>
                  </figure>

                  <figure className="m-0 space-y-2">
                    <div className="relative">
                      <img
                        src={after?.url ?? '/images/pju-night-alt.jpg'}
                        alt="Foto klaim petugas"
                        className="block aspect-[16/10] w-full rounded-xl border-2 border-[#D97706] object-cover"
                      />
                      {after?.geotagWarning && (
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-[#92400E] px-2.5 py-1 font-mono text-xs font-bold text-white shadow-sm">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Anomali {after.distanceMeters ?? '—'} m
                        </span>
                      )}
                    </div>
                    <figcaption className="space-y-0.5">
                      <div className="font-display font-bold text-[#112B44]">
                        2. Klaim Selesai Petugas (After)
                      </div>
                      <div className="text-xs text-[#475569] leading-relaxed">
                        {activeReport.officerLastNote ?? '—'}
                      </div>
                    </figcaption>
                  </figure>

                  <figure className="m-0 space-y-2">
                    <img
                      src={disputePhoto?.url ?? '/images/drain-sidareja.jpg'}
                      alt="Foto bukti sanggahan warga"
                      className="block aspect-[16/10] w-full rounded-xl border-2 border-[#DC2626] object-cover"
                    />
                    <figcaption className="space-y-0.5">
                      <div className="font-display font-bold text-[#991B1B]">
                        3. Bukti Veto Warga
                      </div>
                      <div className="text-xs text-[#475569] leading-relaxed">
                        {disputeRec?.citizenReason ?? '—'}
                      </div>
                    </figcaption>
                  </figure>
                </div>

                {/* Interactive Overlay Slider Comparison for Detailed Inspection */}
                <div className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4">
                  <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Pembanding Interaktif Sebelum vs Klaim Petugas
                  </div>
                  <div className="max-w-2xl">
                    <BeforeAfterSlider
                      photos={activeReport.photos}
                      currentCycle={activeReport.currentCycle}
                      geotagToleranceMeters={activeReport.geotagToleranceMeters}
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Auditor Ruling Panel */}
          <div className="grid grid-cols-1 items-end gap-4 border-t border-[#DDE5EE] pt-5 lg:grid-cols-12 text-sm">
            <div className="space-y-1.5 lg:col-span-6">
              <label htmlFor="audit-note-input" className="block font-bold text-[#112B44]">
                Catatan Putusan Audit (wajib 20–2.000 karakter, tercatat permanen)
              </label>
              <Textarea
                id="audit-note-input"
                rows={3}
                value={auditNotes}
                onChange={(e) => setAuditNotes(e.target.value)}
                placeholder="Tuliskan dasar pertimbangan pemeriksaan 3 bukti foto dan data geotag..."
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 lg:col-span-6">
              <Select
                aria-label="Tenggat pengerjaan ulang"
                value={reopenHours}
                onChange={(e) => setReopenHours(Number(e.target.value) as 24 | 48 | 72)}
                className="w-32 font-mono font-bold"
              >
                <option value={24}>24 Jam</option>
                <option value={48}>48 Jam</option>
                <option value={72}>72 Jam</option>
              </Select>
              <Button
                variant="danger"
                disabled={auditNotes.trim().length < 20}
                onClick={() => setConfirmAction('REOPEN')}
              >
                Putus Kerjakan Ulang
              </Button>
              <Button
                variant="primary"
                disabled={auditNotes.trim().length < 20}
                onClick={() => setConfirmAction('CLOSE_VALID')}
              >
                Klaim Petugas Sah
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#DDE5EE] overflow-clip rounded-2xl border border-[#DDE5EE] bg-white">
          {activeList.map((r) => (
            <div
              key={r.id}
              className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center hover:bg-[#F4F7FA]/70"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-mono font-bold text-[#475569]">{r.ticketCode}</span>
                  <StatusIndicator status={r.status} compact />
                  {r.isSecret && (
                    <RiskFlag kind="secret" label={`Rahasia · Pelapor: ${r.reporterName}`} />
                  )}
                  {r.isSlaOverdue && <RiskFlag kind="overdue" label="Overdue SLA" />}
                  {r.isMilestoneOverdue && (
                    <RiskFlag kind="milestone" label="Milestone APBD Terlambat" />
                  )}
                </div>
                <div className="truncate font-display text-base font-bold text-[#112B44]">
                  {r.title}
                </div>
                <div className="text-sm text-[#475569]">
                  {unitName(r.opdUnitId)} · {r.addressHint}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <SlaCountdown report={r} serverTime={serverTime} compact />
                <Link
                  to={`/tiket/${r.ticketCode}`}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[#7B8FA6] bg-white px-4 text-sm font-semibold text-[#112B44] hover:bg-[#F4F7FA] no-underline"
                >
                  Tinjau
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalDialog
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === 'REOPEN'
            ? `Konfirmasi Putusan Kerjakan Ulang (${reopenHours} Jam)?`
            : 'Konfirmasi Putusan Klaim Petugas Sah?'
        }
        description={
          confirmAction === 'REOPEN'
            ? 'Tiket akan dibuka kembali ke siklus berikutnya, SLA dilanjutkan, dan unit mendapat penalti keterlambatan permanen.'
            : 'Tiket akan ditutup permanen sebagai Ditutup Audit dan tidak dapat diubah kembali.'
        }
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={() => setConfirmAction(null)}>
            Batal
          </Button>
          <Button
            variant={confirmAction === 'REOPEN' ? 'danger' : 'primary'}
            isLoading={ruleMut.isPending}
            onClick={() => confirmAction && ruleMut.mutate(confirmAction)}
          >
            Tetapkan Putusan
          </Button>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
