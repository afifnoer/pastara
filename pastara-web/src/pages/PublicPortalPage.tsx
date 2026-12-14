import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CilacapMap } from '@/components/map/CilacapMap';
import { Button } from '@/components/ui/Button';
import { Input, Select, Skeleton } from '@/components/ui/Input';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { RiskFlag, StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { ReportCardImage } from '@/components/tickets/ReportCardImage';
import { SlaCountdown } from '@/components/tickets/SlaCountdown';
import { getCategoryColor } from '@/config/categoryColors';
import { STATUS_CONFIG } from '@/config/statuses';
import { useAuth } from '@/context/AuthContext';
import { buildTicketLinkState } from '@/lib/navigation';
import { pastaraService } from '@/services/pastaraService';
import { PastaraApiError, type TicketStatus } from '@/types/pastara';

const PAGE_SIZE = 20;

const ACTIVE_STATUS_OPTIONS: TicketStatus[] = [
  'ROUTED_TO_UNIT',
  'IN_PROGRESS',
  'PENDING_CITIZEN_SIGN_OFF',
  'BUDGET_SCHEDULED',
  'DISPUTED',
  'REOPENED_BY_AUDIT',
];

const SORT_LABELS: Record<'newest' | 'upvotes' | 'sla', string> = {
  newest: 'Terbaru',
  upvotes: 'Dukungan Terbanyak',
  sla: 'Sisa Waktu Tersedikit',
};

export default function PublicPortalPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'ALL';
  const initialDistrict = searchParams.get('district') || 'ALL';

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>(initialCategory);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [districtId, setDistrictId] = useState<string>(initialDistrict);
  const [sortBy, setSortBy] = useState<'newest' | 'upvotes' | 'sla'>('newest');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<string>('ALL');
  const [draftDistrict, setDraftDistrict] = useState<string>(initialDistrict);
  const [draftSort, setDraftSort] = useState<'newest' | 'upvotes' | 'sla'>('newest');
  const [draftOverdue, setDraftOverdue] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [legendOpen, setLegendOpen] = useState(true);

  const openFilterModal = () => {
    setDraftStatus(statusFilter);
    setDraftDistrict(districtId);
    setDraftSort(sortBy);
    setDraftOverdue(overdueOnly);
    setFilterModalOpen(true);
  };

  const applyFilterModal = () => {
    setStatusFilter(draftStatus);
    setDistrictId(draftDistrict);
    updateUrlParam('district', draftDistrict);
    setSortBy(draftSort);
    setOverdueOnly(draftOverdue);
    setPage(1);
    setFilterModalOpen(false);
  };

  const resetAllFilters = () => {
    setDraftStatus('ALL');
    setDraftDistrict('ALL');
    setDraftSort('newest');
    setDraftOverdue(false);
    setStatusFilter('ALL');
    setDistrictId('ALL');
    updateUrlParam('district', 'ALL');
    setSortBy('newest');
    setOverdueOnly(false);
    setPage(1);
    setFilterModalOpen(false);
  };

  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      return;
    }
    const timer = window.setTimeout(() => setDebouncedSearch(trimmed), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const baseFilterParams = useMemo(
    () => ({
      status: statusFilter !== 'ALL' ? (statusFilter as TicketStatus) : undefined,
      statusGroup: statusFilter === 'ALL' ? ('ACTIVE' as const) : undefined,
      districtId: districtId !== 'ALL' ? districtId : undefined,
      overdueOnly: overdueOnly || undefined,
    }),
    [statusFilter, districtId, overdueOnly],
  );

  const filterParams = useMemo(
    () => ({
      ...baseFilterParams,
      categoryId: categoryId !== 'ALL' ? categoryId : undefined,
    }),
    [baseFilterParams, categoryId],
  );

  const reportsQuery = useQuery({
    queryKey: ['public-reports', { ...filterParams, q: debouncedSearch, sortBy, page }],
    queryFn: () =>
      pastaraService.browsePublicReports({
        ...filterParams,
        q: debouncedSearch || undefined,
        sortBy,
        page,
        perPage: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });

  const baseMarkersQuery = useQuery({
    queryKey: ['public-map-markers', baseFilterParams],
    queryFn: () => pastaraService.getPublicMapMarkers(baseFilterParams),
  });

  const markersQuery = useQuery({
    queryKey: ['public-map-markers', filterParams],
    queryFn: () => pastaraService.getPublicMapMarkers(filterParams),
    enabled: categoryId !== 'ALL',
  });

  const scorecardQuery = useQuery({
    queryKey: ['public-scorecard', 'all'],
    queryFn: () => pastaraService.getPublicScorecard({ sort: 'compliance_desc' }),
  });

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => pastaraService.getMasterData(),
  });

  const upvoteMut = useMutation({
    mutationFn: (reportId: string) => pastaraService.upvoteReport(reportId),
    onSuccess: (updated) => {
      notify(
        `+1 Dukungan dicatat pada ${updated.ticketCode}. Anda otomatis memantau progresnya.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['public-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['public-map-markers'] });
      void queryClient.invalidateQueries({ queryKey: ['public-portal'] });
      void queryClient.invalidateQueries({ queryKey: ['warga-dashboard'] });
    },
    onError: (err) => {
      notify(err instanceof PastaraApiError ? err.message : 'Gagal memberi dukungan.', 'error');
    },
  });

  const updateUrlParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val === 'ALL') next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
  };

  const categories = useMemo(
    () => masterQuery.data?.categories ?? [],
    [masterQuery.data?.categories],
  );
  const publicCategories = useMemo(
    () => categories.filter((c) => c.isActive !== false && !c.recommendSecret),
    [categories],
  );
  const hiddenMapCategoryIds = useMemo(
    () => new Set(categories.filter((c) => c.recommendSecret).map((c) => c.id)),
    [categories],
  );

  const pagedReports = useMemo(
    () =>
      (reportsQuery.data?.reports ?? []).filter(
        (item) => !hiddenMapCategoryIds.has(item.categoryId),
      ),
    [reportsQuery.data?.reports, hiddenMapCategoryIds],
  );

  const activeMarkersData = categoryId === 'ALL' ? baseMarkersQuery.data : markersQuery.data;

  const mapReports = useMemo(() => {
    const byId = new Map<string, (typeof pagedReports)[number]>();
    const rawMarkers = activeMarkersData?.reports ?? [];
    const q = debouncedSearch.trim().toLowerCase();

    for (const marker of rawMarkers) {
      if (hiddenMapCategoryIds.has(marker.categoryId)) continue;
      if (q) {
        const matches =
          marker.title.toLowerCase().includes(q) ||
          marker.ticketCode.toLowerCase().includes(q) ||
          marker.addressHint.toLowerCase().includes(q);
        if (!matches) continue;
      }
      byId.set(marker.id, marker);
    }

    // Prefer paged card resources where available because they carry full slaDeadlineAt
    for (const item of pagedReports) {
      if (hiddenMapCategoryIds.has(item.categoryId)) continue;
      byId.set(item.id, item);
    }

    return Array.from(byId.values());
  }, [activeMarkersData?.reports, pagedReports, debouncedSearch, hiddenMapCategoryIds]);

  const unfilteredMapReports = useMemo(() => {
    const rawMarkers = (baseMarkersQuery.data?.reports ?? []).filter(
      (marker) => !hiddenMapCategoryIds.has(marker.categoryId),
    );
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return rawMarkers;
    return rawMarkers.filter(
      (marker) =>
        marker.title.toLowerCase().includes(q) ||
        marker.ticketCode.toLowerCase().includes(q) ||
        marker.addressHint.toLowerCase().includes(q),
    );
  }, [baseMarkersQuery.data?.reports, debouncedSearch, hiddenMapCategoryIds]);

  const totalCount = reportsQuery.data?.meta.total ?? pagedReports.length;
  const totalPages = Math.max(1, reportsQuery.data?.meta.lastPage ?? 1);
  const safePage = Math.min(page, totalPages);

  const selectedReport =
    pagedReports.find((r) => r.id === selectedId) ??
    mapReports.find((r) => r.id === selectedId) ??
    pagedReports[0] ??
    mapReports[0] ??
    null;

  const hasUpvotedSelected = selectedReport
    ? (selectedReport.hasUpvoted ?? (user ? selectedReport.upvoterIds.includes(user.id) : false))
    : false;
  const isOwnSelected = selectedReport
    ? (selectedReport.isOwnReport ?? (user ? selectedReport.reporterId === user.id : false))
    : false;

  const districts = masterQuery.data?.districts ?? [];
  const units = masterQuery.data?.units ?? [];
  const stats = scorecardQuery.data?.stats;
  const serverTime =
    reportsQuery.data?.serverTime ??
    activeMarkersData?.serverTime ??
    new Date().toISOString();

  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? 'Unit Kerja';
  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? '';
  const categoryById = (id: string) => categories.find((c) => c.id === id);
  const categoryShort = (id: string) => categoryById(id)?.shortName ?? '';

  const categoryCountsOnMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of unfilteredMapReports) {
      counts.set(r.categoryId, (counts.get(r.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [unfilteredMapReports]);

  const categoryTabs = [
    { id: 'ALL', label: 'Semua', dotColor: '#112B44' },
    ...publicCategories.map((c, idx) => ({
      id: c.id,
      label: c.shortName,
      dotColor: getCategoryColor(c, idx).hex,
    })),
  ];

  const activeFilterChips = [
    categoryId !== 'ALL' && !categoryTabs.some((t) => t.id === categoryId)
      ? {
          id: 'category',
          label: categoryShort(categoryId) || 'Kategori',
          clear: () => {
            setCategoryId('ALL');
            updateUrlParam('category', 'ALL');
            setPage(1);
          },
        }
      : null,
    statusFilter !== 'ALL'
      ? {
          id: 'status',
          label: STATUS_CONFIG[statusFilter as TicketStatus]?.shortLabel ?? statusFilter,
          clear: () => {
            setStatusFilter('ALL');
            setPage(1);
          },
        }
      : null,
    districtId !== 'ALL'
      ? {
          id: 'district',
          label: `Kec. ${districtName(districtId)}`,
          clear: () => {
            setDistrictId('ALL');
            updateUrlParam('district', 'ALL');
            setPage(1);
          },
        }
      : null,
    overdueOnly
      ? {
          id: 'overdue',
          label: 'Melewati Batas Waktu',
          clear: () => {
            setOverdueOnly(false);
            setPage(1);
          },
        }
      : null,
    sortBy !== 'newest'
      ? {
          id: 'sort',
          label: `Urut: ${SORT_LABELS[sortBy]}`,
          clear: () => {
            setSortBy('newest');
            setPage(1);
          },
        }
      : null,
  ].filter(Boolean) as Array<{ id: string; label: string; clear: () => void }>;

  const modalActiveCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (districtId !== 'ALL' ? 1 : 0) +
    (overdueOnly ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const handleUpvote = (reportId: string) => {
    if (!user) {
      navigate('/masuk');
      return;
    }
    upvoteMut.mutate(reportId);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] bg-white lg:grid lg:h-[calc(100dvh-64px)] lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:overflow-clip">
      {/* Mobile View Switcher (keeps list native-scrollable & map touch-free of scroll conflicts) */}
      <div className="sticky top-16 z-20 flex items-center gap-2 border-b border-[#DCE3EC] bg-white px-4 py-2.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileView('list')}
          aria-pressed={mobileView === 'list'}
          className={
            mobileView === 'list'
              ? 'min-h-[44px] flex-1 rounded-lg border border-[#112B44] bg-[#112B44] px-3 text-[14px] font-bold text-white'
              : 'min-h-[44px] flex-1 rounded-lg border border-[#7B8FA6] bg-white px-3 text-[14px] font-semibold text-[#112B44]'
          }
        >
          Daftar Laporan ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileView('map');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          aria-pressed={mobileView === 'map'}
          className={
            mobileView === 'map'
              ? 'min-h-[44px] flex-1 rounded-lg border border-[#112B44] bg-[#112B44] px-3 text-[14px] font-bold text-white'
              : 'min-h-[44px] flex-1 rounded-lg border border-[#7B8FA6] bg-white px-3 text-[14px] font-semibold text-[#112B44]'
          }
        >
          Tampilan Peta
        </button>
      </div>

      {/* Left Daylight Feed Rail (native page scroll on mobile; independent scroll on desktop) */}
      <section
        aria-label="Daftar laporan warga"
        className={`${
          mobileView === 'map' ? 'hidden lg:flex' : 'flex'
        } flex-col border-b border-[#DDE5EE] bg-white lg:col-span-5 lg:h-full lg:min-h-0 lg:overflow-clip lg:border-r lg:border-b-0 xl:col-span-4`}
      >
        {/* Header + Search & Category Filter */}
        <div className="space-y-2.5 border-b border-[#DDE5EE] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-tight text-[#112B44]">
                Peta Laporan Berjalan
              </h1>
              <Link
                to="/#peta-selesai"
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#077A57] hover:text-[#066346] hover:underline no-underline"
              >
                <span>Laporan selesai ada di Beranda</span>
                <ArrowRight className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
              </Link>
            </div>
            <span className="shrink-0 font-mono text-xs font-bold text-[#077A57] tabular-nums">
              {totalCount} aktif
            </span>
          </div>

          <div role="search" className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#425466]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Cari judul atau kode tiket"
                placeholder="Cari jalan, desa, atau PST-..."
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-10"
              />
            </div>
            <Button
              variant={modalActiveCount > 0 ? 'primary' : 'outline'}
              size="sm"
              onClick={openFilterModal}
              aria-label="Buka filter lanjutan laporan"
              aria-haspopup="dialog"
              className="relative shrink-0 gap-1.5 px-3"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              <span>Filter</span>
              {modalActiveCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1 font-mono text-[11px] font-bold text-white tabular-nums">
                  {modalActiveCount}
                </span>
              )}
            </Button>
          </div>

          <div
            role="group"
            aria-label="Filter kategori masalah"
            className="grid grid-cols-2 gap-1.5"
          >
            {masterQuery.isLoading && categories.length === 0
              ? Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-[40px] w-full rounded-lg" />
                ))
              : categoryTabs.map((catTab) => {
              const active =
                (categoryTabs.some((t) => t.id === categoryId) ? categoryId : 'ALL') === catTab.id;
              return (
                <button
                  key={catTab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCategoryId(catTab.id);
                    setSelectedId(null);
                    updateUrlParam('category', catTab.id);
                    setPage(1);
                  }}
                  className={
                    active
                      ? 'inline-flex min-h-[40px] w-full items-center gap-2 truncate rounded-lg border border-[#112B44] bg-[#112B44] px-3 py-1.5 text-left text-[13px] font-semibold text-white transition-colors'
                      : 'inline-flex min-h-[40px] w-full items-center gap-2 truncate rounded-lg border border-[#DCE3EC] bg-[#F4F7FA] px-3 py-1.5 text-left text-[13px] font-semibold text-[#112B44] transition-colors hover:border-[#7B8FA6] hover:bg-white'
                  }
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/80"
                    style={{ backgroundColor: catTab.id === 'ALL' && active ? '#34D399' : catTab.dotColor }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{catTab.label}</span>
                </button>
              );
            })}
          </div>

          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#0D986E]/30 bg-[#ECFDF5] px-2.5 text-xs font-semibold text-[#112B44] hover:bg-[#D1FAE5] cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                </button>
              ))}
              {activeFilterChips.length > 1 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#DCE3EC] bg-white px-2.5 text-xs font-semibold text-[#425466] hover:border-[#7B8FA6] hover:text-[#112B44] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Quiet 3-Stat Hairline Strip (Active Work Overview) */}
        <div className="grid grid-cols-3 divide-x divide-[#DDE5EE] border-b border-[#DDE5EE] bg-[#F4F7FA] py-2.5 text-center tabular-nums">
          <div>
            <div className="font-display text-base font-extrabold text-[#EA580C]">
              {stats ? stats.inProgress : '0'}
            </div>
            <div className="text-xs font-medium text-[#425466]">Sedang Dikerjakan</div>
          </div>
          <div>
            <div className="font-display text-base font-extrabold text-[#1E40AF]">
              {stats ? stats.budgetScheduled : '0'}
            </div>
            <div className="text-xs font-medium text-[#425466]">Masuk Anggaran</div>
          </div>
          <div>
            <div className="font-display text-base font-extrabold text-[#92400E]">
              {stats ? stats.pendingSignOff : '0'}
            </div>
            <div className="text-xs font-medium text-[#425466]">Konfirmasi Warga</div>
          </div>
        </div>

        {/* Report Feed: native scroll on mobile, inner scroll on lg+ desktop */}
        <div className="divide-y divide-[#DDE5EE] lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
          {reportsQuery.isLoading ? (
            <div className="space-y-4 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-3.5">
                  <Skeleton className="h-18 w-20 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3.5 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : reportsQuery.isError ? (
            <EmptyState
              icon={<MapPin className="h-5 w-5" />}
              title="Gagal memuat daftar laporan"
              description={
                reportsQuery.error instanceof PastaraApiError
                  ? reportsQuery.error.message
                  : 'Periksa koneksi Anda lalu coba muat ulang halaman.'
              }
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void reportsQuery.refetch();
                    void baseMarkersQuery.refetch();
                    if (categoryId !== 'ALL') {
                      void markersQuery.refetch();
                    }
                  }}
                >
                  Muat Ulang
                </Button>
              }
            />
          ) : pagedReports.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-5 w-5" />}
              title={
                categoryId !== 'ALL' && categoryById(categoryId)?.recommendSecret
                  ? `Belum ada laporan publik untuk ${categoryShort(categoryId)}`
                  : 'Tidak ada laporan yang cocok'
              }
              description={
                categoryId !== 'ALL' && categoryById(categoryId)?.recommendSecret
                  ? 'Laporan pada kategori ini umumnya dikirim dalam Mode Rahasia demi melindungi pelapor sehingga tidak tampil di peta publik. Gunakan halaman Lacak Laporan dengan Kode Rahasia untuk memantau tiket privat.'
                  : 'Ubah kata kunci pencarian atau hapus penyaring untuk melihat laporan warga lainnya.'
              }
              action={
                categoryId !== 'ALL' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCategoryId('ALL');
                      setSelectedId(null);
                      updateUrlParam('category', 'ALL');
                      setPage(1);
                    }}
                  >
                    Tampilkan Semua Kategori
                  </Button>
                ) : undefined
              }
            />
          ) : (
            pagedReports.map((report) => {
              const isSelected = selectedReport?.id === report.id;
              const thumb =
                report.beforePhotoUrl ??
                report.photos.find((p) => p.type === 'BEFORE')?.url ??
                null;
              return (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(report.id);
                    if (window.innerWidth < 1024) {
                      setMobileView('map');
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                  }}
                  className={`flex w-full gap-3.5 border-0 p-4 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-l-[3px] border-l-[#0D986E] bg-[#ECFDF5]/60'
                      : 'bg-white hover:bg-[#F4F7FA]'
                  }`}
                >
                  <ReportCardImage
                    compact
                    src={thumb}
                    alt={report.title}
                    className="h-[74px] w-[84px] rounded-lg border border-[#DDE5EE]"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusIndicator status={report.status} compact />
                      <span className="font-mono text-xs text-[#64748B] tabular-nums">
                        {report.ticketCode}
                      </span>
                    </div>
                    <div className="line-clamp-2 text-sm font-bold leading-snug text-[#112B44]">
                      {report.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[13px] text-[#425466] tabular-nums">
                      <span className="truncate">
                        {districtName(report.districtId)} · {unitName(report.opdUnitId)}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-xs font-bold text-[#112B44]">
                        <ChevronUp className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.2} />
                        {report.upvoteCount}
                      </span>
                    </div>
                    {(report.isSlaOverdue || report.geotagWarning) && (
                      <div className="flex flex-wrap gap-3 pt-0.5">
                        {report.isSlaOverdue && <RiskFlag kind="overdue" label="Melewati batas waktu" />}
                        {report.geotagWarning && <RiskFlag kind="geotag" label="Peringatan lokasi foto" />}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#DDE5EE] bg-white px-4 py-2.5 text-xs font-medium text-[#425466] tabular-nums">
            <span>
              Hal. {safePage} / {totalPages} ({totalCount} laporan)
            </span>
            <div className="flex gap-1.5">
              <Button
                size="icon"
                variant="outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="min-h-[38px] min-w-[38px]"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="min-h-[38px] min-w-[38px]"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Right Full-Viewport Leaflet Cilacap Map (toggled cleanly on mobile; side-by-side on desktop) */}
      <section
        aria-label="Peta sebaran masalah Kabupaten Cilacap"
        className={`${
          mobileView === 'list' ? 'hidden lg:block' : 'block'
        } relative h-[calc(100dvh-130px)] min-h-[460px] bg-[#DCE7EE] lg:col-span-7 lg:h-full lg:min-h-0 lg:overflow-clip xl:col-span-8`}
      >
        <CilacapMap
          reports={mapReports}
          categories={categories}
          selectedId={selectedReport?.id}
          onSelectReport={(r) => setSelectedId(r.id)}
          className="h-full w-full"
        />

        {/* Floating Interactive Category Color Legend */}
        {publicCategories.length > 0 && (
          <div
            aria-label="Legenda warna kategori titik peta"
            className="absolute top-3 right-3 z-[400] w-[236px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-[#DCE3EC] bg-white/95 shadow-[0_10px_28px_-10px_rgba(17,43,68,0.22)] backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setLegendOpen((v) => !v)}
              aria-expanded={legendOpen}
              className="flex min-h-[40px] w-full items-center justify-between gap-2 border-0 bg-transparent px-3.5 py-2 text-left text-[12.5px] font-bold text-[#112B44] hover:bg-[#F8FAFC]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.2} aria-hidden="true" />
                <span>Titik Kategori ({mapReports.length})</span>
              </span>
              {legendOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              )}
            </button>

            {legendOpen && (
              <div className="space-y-1 border-t border-[#EEF2F6] px-2.5 py-2">
                {publicCategories.map((cat, idx) => {
                  const color = getCategoryColor(cat, idx);
                  const count = categoryCountsOnMap.get(cat.id) ?? 0;
                  const active = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        const nextCat = active ? 'ALL' : cat.id;
                        setCategoryId(nextCat);
                        setSelectedId(null);
                        updateUrlParam('category', nextCat);
                        setPage(1);
                      }}
                      className={`flex min-h-[30px] w-full items-center justify-between gap-2 rounded-lg border-0 px-2 py-1 text-left text-[12px] transition-colors ${
                        active
                          ? 'bg-[#ECFDF5] font-bold text-[#065F46]'
                          : 'bg-transparent font-medium text-[#334155] hover:bg-[#F4F7FA]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border-2 border-white shadow-xs"
                          style={{ backgroundColor: color.hex }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{cat.shortName}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-[#64748B] tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
                {categoryId !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryId('ALL');
                      updateUrlParam('category', 'ALL');
                      setPage(1);
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] py-1.5 text-center text-[11.5px] font-semibold text-[#112B44] hover:bg-[#EDF2F7]"
                  >
                    Tampilkan Semua Kategori
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Floating Selected Ticket Preview Sheet */}
        <AnimatePresence mode="wait">
          {selectedReport && (
            <motion.div
              key={selectedReport.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              className="absolute right-3 bottom-3 left-3 z-[400] overflow-clip rounded-2xl border border-[#DCE3EC] bg-white/98 shadow-[0_14px_34px_-10px_rgba(17,43,68,0.24)] backdrop-blur-sm sm:right-auto sm:bottom-4 sm:left-4 sm:w-[436px]"
            >
              <div className="flex gap-3 p-3.5 sm:gap-4 sm:p-4">
                <ReportCardImage
                  compact
                  src={
                    selectedReport.beforePhotoUrl ??
                    selectedReport.photos.find((p) => p.type === 'BEFORE')?.url
                  }
                  alt={selectedReport.title}
                  loading="eager"
                  className="h-20 w-24 rounded-xl border border-[#DDE5EE] sm:h-24 sm:w-28"
                />
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StatusIndicator status={selectedReport.status} compact />
                      <span className="font-mono text-xs font-semibold text-[#64748B]">
                        {selectedReport.ticketCode}
                      </span>
                    </div>
                    <h2 className="line-clamp-2 text-[15px] font-bold leading-snug text-[#112B44]">
                      {selectedReport.title}
                    </h2>
                    <p className="truncate text-[13px] text-[#425466]">
                      {selectedReport.addressHint} · {unitName(selectedReport.opdUnitId)}
                    </p>
                  </div>
                  <SlaCountdown
                    report={selectedReport}
                    serverTime={serverTime}
                    compact
                    className="pt-1.5"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#DDE5EE] bg-[#F4F7FA] px-4 py-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleUpvote(selectedReport.id)}
                  disabled={
                    upvoteMut.isPending ||
                    (user !== null && user.role !== 'WARGA') ||
                    (user?.role === 'WARGA' && (isOwnSelected || hasUpvotedSelected))
                  }
                  className="tabular-nums"
                >
                  <ChevronUp className="h-4 w-4 text-[#077A57]" strokeWidth={2.2} />
                  <span>
                    {hasUpvotedSelected
                      ? `Didukung (${selectedReport.upvoteCount})`
                      : `Dukung (${selectedReport.upvoteCount})`}
                  </span>
                </Button>
                <Link
                  to={`/tiket/${selectedReport.ticketCode}`}
                  state={buildTicketLinkState(location)}
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-[#112B44] px-4 text-sm font-semibold text-white no-underline transition-colors hover:bg-[#1A3D5F]"
                >
                  Lihat Detail
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Filter & Sort ModalDialog (keeps left feed scroll spacious at all times) */}
      <ModalDialog
        open={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        title="Filter & Urutkan Laporan"
        description="Saring laporan yang sedang berjalan berdasarkan status penanganan, kecamatan, atau prioritas waktu."
        className="w-[min(480px,calc(100vw-32px))]"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="peta-filter-status" className="block text-[13.5px] font-semibold text-[#112B44]">
              Status Laporan
            </label>
            <Select
              id="peta-filter-status"
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value)}
            >
              <option value="ALL">Semua Status Berjalan</option>
              {ACTIVE_STATUS_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  {STATUS_CONFIG[key].label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="peta-filter-district" className="block text-[13.5px] font-semibold text-[#112B44]">
              Kecamatan
            </label>
            <Select
              id="peta-filter-district"
              value={draftDistrict}
              onChange={(e) => setDraftDistrict(e.target.value)}
            >
              <option value="ALL">Semua Kecamatan (24)</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  Kec. {d.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="peta-filter-sort" className="block text-[13.5px] font-semibold text-[#112B44]">
              Urutkan Berdasarkan
            </label>
            <Select
              id="peta-filter-sort"
              value={draftSort}
              onChange={(e) => setDraftSort(e.target.value as 'newest' | 'upvotes' | 'sla')}
            >
              <option value="newest">Terbaru</option>
              <option value="upvotes">Dukungan Terbanyak</option>
              <option value="sla">Sisa Waktu Tersedikit</option>
            </Select>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DDE5EE] bg-[#F8FAFC] px-3.5 text-sm font-medium text-[#112B44]">
            <input
              type="checkbox"
              checked={draftOverdue}
              onChange={(e) => setDraftOverdue(e.target.checked)}
              className="h-4 w-4 accent-[#112B44]"
            />
            <span>Hanya tampilkan laporan melewati batas waktu</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
            <Button type="button" variant="outline" size="sm" onClick={resetAllFilters}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFilterModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={applyFilterModal}>
                Terapkan Filter
              </Button>
            </div>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
