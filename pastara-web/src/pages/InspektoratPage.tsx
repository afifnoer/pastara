import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CalendarClock,
  Clock,
  FileSearch,
  LayoutDashboard,
  Scale,
} from 'lucide-react';
import { OpdBreakdownChart } from '@/components/charts/OpdBreakdownChart';
import { RoleDashboardOverview } from '@/components/dashboard/RoleDashboardOverview';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { BeforeAfterSlider } from '@/components/tickets/BeforeAfterSlider';
import { ReportsTable, type ReportsTableSortOption } from '@/components/tickets/ReportsTable';
import { TableActionButton } from '@/components/tickets/TableActionButtons';
import { Button } from '@/components/ui/Button';
import { Select, Skeleton, Textarea } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { useToast } from '@/components/ui/Toast';
import { formatWib } from '@/lib/sla';
import { useTabSearchParam } from '@/lib/navigation';
import { pastaraService } from '@/services/pastaraService';
import {
  PastaraApiError,
  type InspectorateTabFilter,
  type Report,
  type ScorecardQueryParams,
} from '@/types/pastara';

const INSPECTOR_TABS = [
  'dashboard',
  'disputed',
  'overdue',
  'milestone',
  'all',
  'scorecard',
] as const;

type InspectorTab = (typeof INSPECTOR_TABS)[number];
type PeriodPreset = 'all' | 'this_month' | 'last_month' | 'this_year';

function toServerTab(tab: InspectorTab): InspectorateTabFilter {
  switch (tab) {
    case 'disputed':
      return 'disputed';
    case 'overdue':
      return 'sla_overdue';
    case 'milestone':
      return 'milestone_overdue';
    default:
      return 'all';
  }
}

function buildPeriodParams(preset: PeriodPreset): Pick<ScorecardQueryParams, 'month' | 'year'> {
  if (preset === 'all') return {};
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (preset === 'this_month') return { month, year };
  if (preset === 'last_month') {
    return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
  }
  return { year };
}

export default function InspektoratPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = useTabSearchParam(INSPECTOR_TABS, 'dashboard');
  const [tablePage, setTablePage] = useState(1);
  const [tablePerPage, setTablePerPage] = useState(10);
  const [tableSearch, setTableSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tableSort, setTableSort] = useState<ReportsTableSortOption>('newest');

  const [scorecardPeriod, setScorecardPeriod] = useState<PeriodPreset>('all');
  const [scorecardLevel, setScorecardLevel] = useState<'ALL' | 'OPD' | 'KECAMATAN'>('ALL');
  const [scorecardSort, setScorecardSort] = useState<
    NonNullable<ScorecardQueryParams['sort']>
  >('compliance_asc');

  const [tribunalReport, setTribunalReport] = useState<Report | null>(null);
  const [loadingTribunal, setLoadingTribunal] = useState(false);
  const [auditNotes, setAuditNotes] = useState('');
  const [reopenHours, setReopenHours] = useState<24 | 48 | 72>(48);
  const [confirmAction, setConfirmAction] = useState<'REOPEN' | 'CLOSE_VALID' | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(tableSearch.trim());
      setTablePage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [tableSearch]);

  const handleSelectTab = (next: InspectorTab) => {
    setTab(next);
    setTableSearch('');
    setDebouncedSearch('');
    setTablePage(1);
  };

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const overviewQuery = useQuery({
    queryKey: ['dashboard-overview', 'inspectorate'],
    queryFn: () => pastaraService.getDashboardOverview(10),
  });

  // Unfiltered scorecard summary powers exact cross-OPD sidebar badge counts
  const summaryScorecardQuery = useQuery({
    queryKey: ['inspectorate-scorecard-summary'],
    queryFn: () => pastaraService.getInspectorateScorecard({ sort: 'compliance_asc' }),
  });

  const periodParams = useMemo(() => buildPeriodParams(scorecardPeriod), [scorecardPeriod]);
  const scorecardQuery = useQuery({
    queryKey: ['inspectorate-scorecard', scorecardPeriod, scorecardSort],
    queryFn: () =>
      pastaraService.getInspectorateScorecard({
        ...periodParams,
        sort: scorecardSort,
      }),
    enabled: tab === 'scorecard',
  });

  const serverTab = toServerTab(tab);
  const isTableTab = tab === 'disputed' || tab === 'overdue' || tab === 'milestone' || tab === 'all';
  const serverSort: 'newest' | 'oldest' | 'sla' =
    tableSort === 'oldest' ? 'oldest' : tableSort === 'status' ? 'sla' : 'newest';

  const reportsQuery = useQuery({
    queryKey: [
      'inspectorate-reports',
      serverTab,
      tablePage,
      tablePerPage,
      debouncedSearch,
      serverSort,
    ],
    queryFn: () =>
      pastaraService.listInspectorateReports({
        tab: serverTab,
        q: debouncedSearch || undefined,
        sort: serverSort,
        page: tablePage,
        perPage: tablePerPage,
      }),
    enabled: isTableTab,
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === serverTab ? prev : undefined,
  });

  const units = masterQuery.data?.units ?? [];
  const categories = masterQuery.data?.categories ?? [];
  const districts = masterQuery.data?.districts ?? [];
  const villages = masterQuery.data?.villages ?? [];

  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? 'Unit Kerja';

  const summary = summaryScorecardQuery.data?.summary;
  const overview = overviewQuery.data;
  const disputedCount = summary?.disputedReports ?? overview?.countsByStatus.DISPUTED ?? 0;
  const overdueCount = summary?.slaOverdueReports ?? 0;
  const milestoneCount = summary?.milestoneOverdueReports ?? 0;
  const totalReportsCount = overview?.totalReports ?? summary?.totalReports ?? 0;

  const allScorecards = useMemo(
    () => scorecardQuery.data?.scorecards ?? summaryScorecardQuery.data?.scorecards ?? [],
    [scorecardQuery.data?.scorecards, summaryScorecardQuery.data?.scorecards],
  );

  const scorecards = useMemo(() => {
    if (scorecardLevel === 'OPD') {
      return allScorecards.filter((r) => r.level === 'OPD' || r.level === 'INSPEKTORAT');
    }
    if (scorecardLevel === 'KECAMATAN') {
      return allScorecards.filter((r) => r.level === 'KECAMATAN');
    }
    return allScorecards;
  }, [allScorecards, scorecardLevel]);

  const tableReports = useMemo(() => reportsQuery.data?.reports ?? [], [reportsQuery.data?.reports]);
  const activeReport = tribunalReport;

  const openTribunalFromReport = (report: Report) => {
    setTribunalReport(report);
    setAuditNotes('');
    setReopenHours(48);
  };

  const openTribunalFromMap = async (ticketCode: string) => {
    setLoadingTribunal(true);
    try {
      const detail = await pastaraService.getReportDetail(ticketCode);
      openTribunalFromReport(detail.report);
    } catch (err) {
      notify(
        err instanceof PastaraApiError
          ? err.message
          : 'Gagal memuat detail sanggahan untuk pemeriksaan.',
        'error',
      );
    } finally {
      setLoadingTribunal(false);
    }
  };

  const ruleMut = useMutation({
    mutationFn: (decision: 'REOPEN' | 'CLOSE_VALID') => {
      if (!activeReport) {
        throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Tiket sengketa tidak dipilih.');
      }
      const pendingDispute = [...activeReport.disputes]
        .reverse()
        .find((d) => d.decision === 'PENDING');
      return pastaraService.inspektoratRuleDispute({
        reportId: activeReport.id,
        disputeId: pendingDispute?.id,
        decision,
        auditNotes,
        reopenHours: decision === 'REOPEN' ? reopenHours : undefined,
      });
    },
    onSuccess: (updated, decision) => {
      setConfirmAction(null);
      setAuditNotes('');
      setTribunalReport(null);
      notify(
        decision === 'REOPEN'
          ? `Putusan Kerjakan Ulang (${reopenHours} jam) ditetapkan untuk ${updated.ticketCode}.`
          : `Putusan Perbaikan Sah ditetapkan untuk ${updated.ticketCode}.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['inspectorate-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['inspectorate-scorecard'] });
      void queryClient.invalidateQueries({ queryKey: ['inspectorate-scorecard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview', 'inspectorate'] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) =>
      notify(err instanceof PastaraApiError ? err.message : 'Gagal menyimpan putusan.', 'error'),
  });

  const initialLoading =
    (tab === 'dashboard' && overviewQuery.isLoading && !overview) ||
    (tab === 'scorecard' && scorecardQuery.isLoading && scorecards.length === 0);

  return (
    <WorkspaceShell
      roleBadge="INSPEKTORAT DAERAH"
      unitLabel="Inspektorat Kab. Cilacap"
      workspaceTitle={
        tab === 'dashboard'
          ? 'Dashboard Pengawasan Inspektorat'
          : tab === 'disputed'
            ? 'Pemeriksaan Sanggahan Warga'
            : tab === 'overdue'
              ? 'Laporan Melewati Batas Waktu'
              : tab === 'milestone'
                ? 'Proyek Anggaran Terlambat'
                : tab === 'scorecard'
                  ? 'Rapor Kinerja Semua Dinas'
                  : 'Semua Tiket Kabupaten Cilacap'
      }
      workspaceSubtitle="Awasi keterlambatan penanganan, tinjau sanggahan warga dengan bukti foto lapangan, dan pantau kinerja seluruh dinas."
      escrowNotice="Setiap keputusan pemeriksaan dicatat permanen dan langsung memengaruhi nilai kinerja dinas terkait."
      activeNav={tab}
      onSelectNav={handleSelectTab}
      navItems={[
        {
          id: 'dashboard',
          group: 'Ringkasan',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'disputed',
          group: 'Pengawasan',
          label: 'Perlu Diperiksa',
          count: disputedCount,
          alert: true,
          icon: <Scale className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'overdue',
          group: 'Pengawasan',
          label: 'Lewat Batas Waktu',
          count: overdueCount,
          alert: true,
          icon: <Clock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'milestone',
          group: 'Pengawasan',
          label: 'Anggaran Terlambat',
          count: milestoneCount,
          icon: <CalendarClock className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'all',
          group: 'Data & Rapor',
          label: 'Semua Tiket',
          count: totalReportsCount,
          icon: <FileSearch className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          id: 'scorecard',
          group: 'Data & Rapor',
          label: 'Rapor Dinas',
          icon: <BarChart3 className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]}
    >
      {initialLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : tab === 'dashboard' ? (
        <RoleDashboardOverview
          reports={tableReports}
          overview={overview}
          categories={categories}
          heading="Ringkasan Pengawasan Kabupaten Cilacap"
          subheading="Grafik kategori laporan lintas dinas dan peta titik status seluruh Kabupaten Cilacap."
          actionSlot={
            <Button variant="primary" isLoading={loadingTribunal} onClick={() => handleSelectTab('disputed')}>
              Periksa Sanggahan ({disputedCount})
            </Button>
          }
          onSelectMapReport={(r) => {
            if (r.status === 'DISPUTED') {
              void openTribunalFromMap(r.ticketCode);
            }
          }}
        />
      ) : tab === 'scorecard' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3EC] bg-white px-4 py-3">
            <div className="text-[14px] text-[#425466]">
              Rapor internal Inspektorat mencakup seluruh laporan (termasuk{' '}
              <strong className="text-[#112B44]">{scorecardQuery.data?.summary.secretReports ?? summary?.secretReports ?? 0}</strong>{' '}
              laporan rahasia).
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                aria-label="Filter tingkat unit kerja"
                value={scorecardLevel}
                onChange={(e) => setScorecardLevel(e.target.value as 'ALL' | 'OPD' | 'KECAMATAN')}
                className="w-44"
              >
                <option value="ALL">Semua Unit</option>
                <option value="OPD">OPD &amp; Inspektorat</option>
                <option value="KECAMATAN">Pemerintah Kecamatan</option>
              </Select>
              <Select
                aria-label="Periode rapor internal"
                value={scorecardPeriod}
                onChange={(e) => setScorecardPeriod(e.target.value as PeriodPreset)}
                className="w-44"
              >
                <option value="all">Semua Periode</option>
                <option value="this_month">Bulan Ini</option>
                <option value="last_month">Bulan Lalu</option>
                <option value="this_year">Sepanjang Tahun</option>
              </Select>
              <Select
                aria-label="Urutkan rapor dinas"
                value={scorecardSort}
                onChange={(e) =>
                  setScorecardSort(e.target.value as NonNullable<ScorecardQueryParams['sort']>)
                }
                className="w-48"
              >
                <option value="compliance_asc">Skor Terendah Dulu</option>
                <option value="compliance_desc">Skor Tertinggi Dulu</option>
                <option value="overdue_desc">Terlambat Terbanyak</option>
                <option value="dispute_desc">Sengketa Tertinggi</option>
                <option value="name_asc">Nama Dinas (A–Z)</option>
              </Select>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE3EC] bg-white p-6">
            <h2 className="mb-4 text-[19px] font-bold text-[#112B44]">
              Perbandingan Penyelesaian Lintas Dinas
            </h2>
            <OpdBreakdownChart
              scorecards={scorecards}
              reports={[]}
              maxUnits={scorecardLevel === 'ALL' ? 12 : undefined}
              height={310}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
            <table className="hidden w-full table-fixed border-collapse text-[14px] tabular-nums md:table">
              <thead>
                <tr className="bg-[#F4F7FA] text-[13px] text-[#425466]">
                  <th scope="col" className="w-[28%] border-b border-[#DCE3EC] px-4 py-3.5 text-left font-bold">
                    Dinas / Unit Kerja
                  </th>
                  <th scope="col" className="w-[11%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                    Laporan
                  </th>
                  <th scope="col" className="w-[12%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                    Terlambat
                  </th>
                  <th scope="col" className="w-[15%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                    Kerja Ulang
                  </th>
                  <th scope="col" className="w-[10%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                    Ditolak
                  </th>
                  <th scope="col" className="w-[10%] border-b border-[#DCE3EC] px-3 py-3.5 text-right font-bold">
                    Rahasia
                  </th>
                  <th scope="col" className="w-[14%] border-b border-[#DCE3EC] px-4 py-3.5 text-right font-bold">
                    Skor
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC]">
                {scorecards.map((row) => (
                  <tr key={row.unitId} className="hover:bg-[#F8FAFC]">
                    <th scope="row" className="px-4 py-3.5 text-left font-semibold text-[#112B44]">
                      {row.unitName}
                    </th>
                    <td className="px-3 py-3.5 text-right font-mono">{row.validTickets}</td>
                    <td className="px-3 py-3.5 text-right font-mono font-bold text-[#991B1B]">
                      {row.overdueCount}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-bold text-[#9A3412]">
                      {row.reopenedCount}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono">{row.rejectedCount}</td>
                    <td className="px-3 py-3.5 text-right font-mono">{row.secretCount}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[16px] font-extrabold text-[#112B44]">
                      {row.complianceScore ?? 'Belum ada'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="divide-y divide-[#DCE3EC] md:hidden">
              {scorecards.map((row) => (
                <div key={row.unitId} className="space-y-2 p-4 tabular-nums">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-[#112B44]">{row.unitName}</span>
                    <span className="font-mono text-[17px] font-extrabold text-[#112B44]">
                      {row.complianceScore ?? 'Belum ada'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[13px] text-[#425466]">
                    <span>Laporan: {row.validTickets}</span>
                    <span>Terlambat: {row.overdueCount}</span>
                    <span>Kerja Ulang: {row.reopenedCount}</span>
                    <span>Rahasia: {row.secretCount}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <ReportsTable
          reports={tableReports}
          categories={categories}
          districts={districts}
          villages={villages}
          units={units}
          showUnitColumn
          showStatusFilter={false}
          selectedReportId={tribunalReport?.id ?? null}
          emptyMessage="Tidak ada laporan pada daftar ini."
          serverMode={{
            meta: reportsQuery.data?.meta ?? {
              currentPage: tablePage,
              lastPage: 1,
              perPage: tablePerPage,
              total: tableReports.length,
            },
            pageSize: tablePerPage,
            search: tableSearch,
            statusGroup: 'ALL',
            sortBy: tableSort,
            isLoading: reportsQuery.isFetching,
            onPageChange: setTablePage,
            onPageSizeChange: (nextSize) => {
              setTablePerPage(nextSize);
              setTablePage(1);
            },
            onSearchChange: setTableSearch,
            onStatusGroupChange: () => {},
            onSortChange: (nextSort) => {
              setTableSort(nextSort);
              setTablePage(1);
            },
          }}
          renderRowAction={(report) =>
            report.status === 'DISPUTED' ? (
              <TableActionButton
                intent="navy"
                title="Periksa bukti dan buat putusan"
                icon={
                  <Scale
                    className="h-3.5 w-3.5 shrink-0 text-[#93C5FD] transition-transform duration-150 group-hover:scale-110 group-hover:text-white"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                }
                onClick={() => openTribunalFromReport(report)}
              >
                Periksa
              </TableActionButton>
            ) : null
          }
        />
      )}

      {/* Modal Pemeriksaan Bukti 3 Foto & Putusan Inspektorat */}
      <ModalDialog
        open={Boolean(activeReport)}
        onClose={() => setTribunalReport(null)}
        title={activeReport ? `Pemeriksaan Sanggahan ${activeReport.ticketCode}` : 'Pemeriksaan'}
        className="max-w-4xl"
      >
        {activeReport &&
          (() => {
            const before = activeReport.photos.find((p) => p.type === 'BEFORE');
            const after = [...activeReport.photos]
              .reverse()
              .find((p) => p.type === 'AFTER' && p.cycle === activeReport.currentCycle)
              ?? [...activeReport.photos].reverse().find((p) => p.type === 'AFTER');
            const disputePhoto = [...activeReport.photos]
              .reverse()
              .find((p) => p.type === 'DISPUTE' && p.cycle === activeReport.currentCycle)
              ?? [...activeReport.photos].reverse().find((p) => p.type === 'DISPUTE');
            const disputeRec = [...activeReport.disputes]
              .reverse()
              .find((d) => d.decision === 'PENDING');

            return (
              <div className="space-y-5 text-[15px]">
                <div className="space-y-1.5 rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusIndicator status={activeReport.status} />
                    {activeReport.geotagWarning && (
                      <RiskFlag kind="geotag" label="Lokasi foto jauh dari titik laporan" />
                    )}
                  </div>
                  <h3 className="text-[17px] font-bold text-[#112B44]">{activeReport.title}</h3>
                  <p className="text-[14px] text-[#425466]">
                    Dinas: <strong className="text-[#112B44]">{unitName(activeReport.opdUnitId)}</strong> ·
                    Pelapor: <strong className="text-[#112B44]">{activeReport.reporterName}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 text-[14px] md:grid-cols-3">
                  <figure className="m-0 space-y-1.5">
                    <img
                      src={before?.url ?? '/images/drain-sidareja.jpg'}
                      alt="Foto kondisi awal"
                      className="block aspect-[16/10] w-full rounded-xl border border-[#DCE3EC] object-cover"
                    />
                    <figcaption className="font-semibold text-[#112B44]">
                      1. Kondisi Awal ({before?.uploadedAt ? formatWib(before.uploadedAt).split(',')[0] : formatWib(activeReport.createdAt).split(',')[0]})
                    </figcaption>
                  </figure>
                  <figure className="m-0 space-y-1.5">
                    <img
                      src={after?.url ?? '/images/drain-after.jpg'}
                      alt="Foto klaim petugas"
                      className="block aspect-[16/10] w-full rounded-xl border border-[#DCE3EC] object-cover"
                    />
                    <figcaption className="font-semibold text-[#112B44]">
                      2. Klaim Petugas ({after?.distanceMeters ?? 0} m dari lokasi)
                    </figcaption>
                  </figure>
                  <figure className="m-0 space-y-1.5">
                    <img
                      src={disputePhoto?.url ?? before?.url ?? '/images/drain-sidareja.jpg'}
                      alt="Foto sanggahan warga"
                      className="block aspect-[16/10] w-full rounded-xl border border-[#FCA5A5] object-cover"
                    />
                    <figcaption className="font-semibold text-[#991B1B]">
                      3. Foto Sanggahan Warga
                    </figcaption>
                  </figure>
                </div>

                {disputeRec && (
                  <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-[14px] text-[#7F1D1D]">
                    <span className="font-bold">Alasan warga menolak: </span>
                    {disputeRec.citizenReason}
                  </div>
                )}

                {before && after && (
                  <BeforeAfterSlider
                    photos={activeReport.photos}
                    currentCycle={activeReport.currentCycle}
                    geotagToleranceMeters={activeReport.geotagToleranceMeters}
                  />
                )}

                <div className="space-y-4 border-t border-[#E8EDF3] pt-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="insp-notes" className="mb-1.5 block font-semibold text-[#112B44]">
                        Catatan Putusan Pemeriksaan (minimal 20 karakter)
                      </label>
                      <Textarea
                        id="insp-notes"
                        rows={3}
                        value={auditNotes}
                        onChange={(e) => setAuditNotes(e.target.value)}
                        placeholder="Tuliskan hasil verifikasi foto dan pertimbangan putusan..."
                      />
                    </div>
                    <div>
                      <label htmlFor="insp-hours" className="mb-1.5 block font-semibold text-[#112B44]">
                        Batas Kerja Ulang
                      </label>
                      <Select
                        id="insp-hours"
                        value={reopenHours}
                        onChange={(e) => setReopenHours(Number(e.target.value) as 24 | 48 | 72)}
                      >
                        <option value={24}>24 jam</option>
                        <option value={48}>48 jam</option>
                        <option value={72}>72 jam</option>
                      </Select>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-3">
                    <Button
                      variant="danger"
                      disabled={auditNotes.trim().length < 20}
                      onClick={() => setConfirmAction('REOPEN')}
                    >
                      Perintahkan Kerjakan Ulang
                    </Button>
                    <Button
                      variant="emerald"
                      disabled={auditNotes.trim().length < 20}
                      onClick={() => setConfirmAction('CLOSE_VALID')}
                    >
                      Nyatakan Perbaikan Sah &amp; Selesai
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
      </ModalDialog>

      <ModalDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title="Konfirmasi Putusan Inspektorat"
      >
        <div className="space-y-4 text-[15px]">
          <p className="text-[#425466]">
            {confirmAction === 'REOPEN'
              ? `Dinas terkait akan diwajibkan mengerjakan ulang laporan ini dalam ${reopenHours} jam.`
              : 'Laporan akan dinyatakan selesai berdasarkan hasil pemeriksaan bukti Inspektorat.'}
          </p>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              Batal
            </Button>
            <Button
              variant={confirmAction === 'REOPEN' ? 'danger' : 'emerald'}
              isLoading={ruleMut.isPending}
              onClick={() => confirmAction && ruleMut.mutate(confirmAction)}
            >
              Simpan Putusan
            </Button>
          </div>
        </div>
      </ModalDialog>
    </WorkspaceShell>
  );
}
