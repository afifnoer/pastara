import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  Download,
  ExternalLink,
  Inbox,
  Lock,
  MapPin,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import {
  STATUS_CONFIG,
  STATUS_FILTER_GROUPS,
  matchesStatusGroup,
  type StatusGroupKey,
} from '@/config/statuses';
import { cn } from '@/lib/cn';
import { formatWib } from '@/lib/sla';
import type { Category, District, OpdUnit, Report, Village } from '@/types/pastara';

type SortOption = 'newest' | 'oldest' | 'status';

interface ReportsTableProps {
  reports: Report[];
  categories: Category[];
  districts?: District[];
  villages?: Village[];
  units?: OpdUnit[];
  emptyMessage?: string;
  showSearch?: boolean;
  showStatusFilter?: boolean;
  showQuickFilters?: boolean;
  showRowNumbers?: boolean;
  enableCsvExport?: boolean;
  defaultStatusGroup?: StatusGroupKey;
  defaultPageSize?: number;
  showUnitColumn?: boolean;
  renderRowAction?: (report: Report) => ReactNode;
  selectedReportId?: string | null;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

export function ReportsTable({
  reports,
  categories,
  districts = [],
  villages = [],
  units = [],
  emptyMessage = 'Belum ada laporan yang cocok dengan filter saat ini.',
  showSearch = true,
  showStatusFilter = true,
  showQuickFilters = true,
  showRowNumbers = true,
  enableCsvExport = true,
  defaultStatusGroup = 'ALL',
  defaultPageSize = 10,
  showUnitColumn = false,
  renderRowAction,
  selectedReportId,
}: ReportsTableProps) {
  const [query, setQuery] = useState('');
  const [statusGroup, setStatusGroup] = useState<StatusGroupKey>(defaultStatusGroup);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const distMap = useMemo(() => new Map(districts.map((d) => [d.id, d.name])), [districts]);
  const vilMap = useMemo(() => new Map(villages.map((v) => [v.id, v.name])), [villages]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u.name])), [units]);

  const statusCounts = useMemo(() => {
    const counts = new Map<StatusGroupKey, number>();
    counts.set('ALL', reports.length);
    STATUS_FILTER_GROUPS.forEach((g) => {
      if (g.key === 'ALL') return;
      counts.set(
        g.key,
        reports.filter((r) => matchesStatusGroup(r.status, g.key)).length,
      );
    });
    return counts;
  }, [reports]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (!matchesStatusGroup(r.status, statusGroup)) return false;
      if (!q) return true;
      const catName = catMap.get(r.categoryId)?.name.toLowerCase() ?? '';
      const distName = distMap.get(r.districtId)?.toLowerCase() ?? '';
      const vilName = vilMap.get(r.villageId)?.toLowerCase() ?? '';
      const unitName = unitMap.get(r.opdUnitId)?.toLowerCase() ?? '';
      return (
        r.ticketCode.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.addressHint.toLowerCase().includes(q) ||
        catName.includes(q) ||
        distName.includes(q) ||
        vilName.includes(q) ||
        unitName.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'status') {
        return STATUS_CONFIG[a.status].shortLabel.localeCompare(
          STATUS_CONFIG[b.status].shortLabel,
          'id-ID',
        );
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [reports, query, statusGroup, sortBy, catMap, distMap, vilMap, unitMap]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const hasActiveFilter = statusGroup !== 'ALL' || query.trim() !== '';

  const resetFilters = () => {
    setQuery('');
    setStatusGroup('ALL');
    setPage(1);
  };

  const handleCopyCode = (ticketCode: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(ticketCode);
    }
    setCopiedCode(ticketCode);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === ticketCode ? null : prev));
    }, 1800);
  };

  const handleExportCsv = () => {
    const headers = ['No', 'Kode Tiket', 'Tanggal', 'Judul', 'Lokasi', 'Kategori', 'Dinas', 'Status'];
    const rows = filteredAndSorted.map((r, idx) => {
      const dist = distMap.get(r.districtId);
      const vil = vilMap.get(r.villageId);
      const location = vil ? `${vil}${dist ? `, Kec. ${dist}` : ''}` : r.addressHint;
      return [
        idx + 1,
        r.ticketCode,
        formatWib(r.createdAt),
        r.title,
        location,
        catMap.get(r.categoryId)?.shortName ?? 'Umum',
        unitMap.get(r.opdUnitId) ?? 'Unit Pemerintah',
        STATUS_CONFIG[r.status].label,
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-pastara-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleDateSort = () => {
    setSortBy((prev) => (prev === 'newest' ? 'oldest' : 'newest'));
    setPage(1);
  };

  const quickChips = STATUS_FILTER_GROUPS.filter(
    (g) => g.key === 'ALL' || (statusCounts.get(g.key) ?? 0) > 0 || g.key === statusGroup,
  );
  const hasRowAction = Boolean(renderRowAction);

  return (
    <div className="admin-card overflow-hidden rounded-xl">
      {(showSearch || showStatusFilter || enableCsvExport) && (
        <div className="space-y-3 border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
          <div
            role="search"
            aria-label="Cari dan saring laporan"
            className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between"
          >
            {showSearch && (
              <div className="relative flex-1 lg:max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari kode tiket, lokasi, atau isi laporan..."
                  className="pl-10"
                  aria-label="Cari laporan"
                />
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {showStatusFilter && (
                <div className="w-full sm:w-52">
                  <Select
                    value={statusGroup}
                    onChange={(e) => {
                      setStatusGroup(e.target.value as StatusGroupKey);
                      setPage(1);
                    }}
                    aria-label="Filter berdasarkan status laporan"
                  >
                    {STATUS_FILTER_GROUPS.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.label}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="w-full sm:w-44">
                <Select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as SortOption);
                    setPage(1);
                  }}
                  aria-label="Urutkan laporan"
                >
                  <option value="newest">Terbaru dulu</option>
                  <option value="oldest">Terlama dulu</option>
                  <option value="status">Urutkan status</option>
                </Select>
              </div>

              {enableCsvExport && filteredAndSorted.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleExportCsv}
                  className="shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-[#425466]" strokeWidth={1.85} aria-hidden="true" />
                  <span>Unduh CSV</span>
                </Button>
              )}
            </div>
          </div>

          {showStatusFilter && showQuickFilters && quickChips.length > 1 && (
            <div
              role="group"
              aria-label="Filter cepat status"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {quickChips.map((chip) => {
                const active = chip.key === statusGroup;
                const count = statusCounts.get(chip.key) ?? 0;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStatusGroup(chip.key);
                      setPage(1);
                    }}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold transition-colors',
                      active
                        ? 'border-[#112B44] bg-[#112B44] text-white'
                        : 'border-[#E2E8F0] bg-white text-[#425466] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#112B44]',
                    )}
                  >
                    {chip.key !== 'ALL' && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: active ? '#34D399' : chip.dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{chip.label}</span>
                    <span
                      className={cn(
                        'font-mono text-[11px] tabular-nums',
                        active ? 'text-white/80' : 'text-[#64748B]',
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {filteredAndSorted.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
          title="Belum ada laporan yang ditampilkan"
          description={emptyMessage}
          action={
            hasActiveFilter ? (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                Tampilkan Semua Laporan
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Fixed-fit desktop table: zero horizontal scrollbar */}
          <table className="hidden w-full table-fixed border-collapse text-left md:table">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11.5px] font-semibold tracking-wider text-[#64748B] uppercase">
                {showRowNumbers && (
                  <th scope="col" className="w-[5%] px-2.5 py-3 text-center">
                    No.
                  </th>
                )}
                <th
                  scope="col"
                  className={
                    showRowNumbers
                      ? hasRowAction
                        ? 'w-[15%] px-3 py-3'
                        : 'w-[16%] px-3 py-3'
                      : hasRowAction
                        ? 'w-[16%] px-4 py-3'
                        : 'w-[17%] px-4 py-3'
                  }
                >
                  <button
                    type="button"
                    onClick={toggleDateSort}
                    className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] font-semibold tracking-wider text-[#64748B] uppercase hover:text-[#112B44]"
                  >
                    <span>Kode &amp; Tanggal</span>
                    {sortBy === 'newest' ? (
                      <ArrowDown className="h-3.5 w-3.5 text-[#112B44]" strokeWidth={2} aria-hidden="true" />
                    ) : sortBy === 'oldest' ? (
                      <ArrowUp className="h-3.5 w-3.5 text-[#112B44]" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <ArrowUpDown className="h-3.5 w-3.5 opacity-60" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th
                  scope="col"
                  className={
                    showRowNumbers
                      ? hasRowAction
                        ? 'w-[28%] px-3 py-3'
                        : 'w-[33%] px-3 py-3'
                      : hasRowAction
                        ? 'w-[30%] px-3.5 py-3'
                        : 'w-[36%] px-3.5 py-3'
                  }
                >
                  Laporan &amp; Lokasi
                </th>
                <th scope="col" className={showRowNumbers ? 'w-[15%] px-3 py-3' : 'w-[16%] px-3 py-3'}>
                  {showUnitColumn ? 'Kategori & Dinas' : 'Kategori'}
                </th>
                <th
                  scope="col"
                  className={
                    showRowNumbers
                      ? hasRowAction
                        ? 'w-[15%] px-3 py-3'
                        : 'w-[16%] px-3 py-3'
                      : 'w-[16%] px-3 py-3'
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy('status');
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] font-semibold tracking-wider text-[#64748B] uppercase hover:text-[#112B44]"
                  >
                    <span>Status</span>
                    <ArrowUpDown
                      className={cn(
                        'h-3.5 w-3.5',
                        sortBy === 'status' ? 'text-[#112B44]' : 'opacity-60',
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </th>
                <th
                  scope="col"
                  className={cn('px-4 py-3 text-center', hasRowAction ? 'w-[22%]' : 'w-[15%]')}
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6] text-[13.5px] text-[#112B44]">
              {paginated.map((report, idx) => {
                const rowNumber = (safePage - 1) * pageSize + idx + 1;
                const cat = catMap.get(report.categoryId);
                const dist = distMap.get(report.districtId);
                const vil = vilMap.get(report.villageId);
                const unit = unitMap.get(report.opdUnitId);
                const isSelected = selectedReportId === report.id;
                const shortDate = formatWib(report.createdAt).split(',')[0];
                const thumb =
                  report.photos.find((p) => p.type === 'BEFORE')?.url ?? report.photos[0]?.url;
                const isCopied = copiedCode === report.ticketCode;

                return (
                  <tr
                    key={report.id}
                    className={
                      isSelected
                        ? 'bg-[#ECFDF5]/60 transition-colors'
                        : 'transition-colors hover:bg-[#F8FAFC]'
                    }
                  >
                    {showRowNumbers && (
                      <td className="px-2.5 py-3.5 text-center align-top font-mono text-[12px] font-medium text-[#64748B] tabular-nums">
                        {rowNumber}
                      </td>
                    )}

                    <th
                      scope="row"
                      className={cn(
                        'py-3.5 align-top font-mono text-[12.5px] font-bold text-[#112B44] tabular-nums',
                        showRowNumbers ? 'px-3' : 'px-4',
                      )}
                    >
                      <div className="flex items-center gap-1">
                        <span className="truncate">{report.ticketCode}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(report.ticketCode)}
                          aria-label={`Salin kode tiket ${report.ticketCode}`}
                          title={isCopied ? 'Tersalin' : 'Salin kode tiket'}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border-0 bg-transparent text-[#64748B] transition-colors hover:bg-[#EBF1F6] hover:text-[#112B44]"
                        >
                          {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.2} aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" strokeWidth={1.85} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <div className="mt-0.5 font-sans text-[12px] font-normal text-[#64748B]">
                        {shortDate}
                      </div>
                      {report.isSecret && (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#425466]">
                          <Lock className="h-3 w-3" strokeWidth={1.85} aria-hidden="true" />
                          Rahasia
                        </span>
                      )}
                    </th>

                    <td className="px-3 py-3.5 align-top">
                      <div className="flex items-start gap-2.5">
                        {thumb && (
                          <img
                            src={thumb}
                            alt=""
                            loading="lazy"
                            className="mt-0.5 hidden h-9 w-12 shrink-0 rounded-md border border-[#E2E8F0] bg-[#F4F7FA] object-cover xl:block"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="m-0 line-clamp-2 break-words font-semibold leading-snug text-[#112B44]">
                            {report.title}
                          </p>
                          <p className="mt-1 mb-0 flex items-center gap-1 text-[12px] text-[#64748B]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" strokeWidth={1.85} aria-hidden="true" />
                            <span className="truncate">
                              {vil ? `${vil}${dist ? `, Kec. ${dist}` : ''}` : report.addressHint}
                            </span>
                          </p>
                          {(report.isSlaOverdue || report.isMilestoneOverdue) && (
                            <span className="mt-1.5 inline-flex items-center rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                              Melewati batas waktu
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3.5 align-top">
                      <div className="text-[13px] font-semibold leading-snug text-[#112B44]">
                        {cat?.shortName ?? 'Umum'}
                      </div>
                      {showUnitColumn && (
                        <div className="mt-0.5 truncate text-[12px] text-[#64748B]">
                          {unit ?? 'Unit Pemerintah'}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3.5 align-top">
                      <StatusIndicator status={report.status} compact variant="badge" />
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <div className="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
                        {renderRowAction?.(report)}
                        <Link
                          to={`/tiket/${report.ticketCode}`}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] font-semibold whitespace-nowrap text-[#112B44] no-underline shadow-2xs transition-colors hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
                        >
                          <span>Detail</span>
                          <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.85} aria-hidden="true" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Stacked zero-scroll mobile view */}
          <div className="divide-y divide-[#EEF2F6] md:hidden">
            {paginated.map((report, idx) => {
              const rowNumber = (safePage - 1) * pageSize + idx + 1;
              const cat = catMap.get(report.categoryId);
              const dist = distMap.get(report.districtId);
              const vil = vilMap.get(report.villageId);
              const unit = unitMap.get(report.opdUnitId);
              const shortDate = formatWib(report.createdAt).split(',')[0];
              const isCopied = copiedCode === report.ticketCode;

              return (
                <article key={report.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 font-mono text-[12.5px] tabular-nums">
                      {showRowNumbers && (
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                          #{rowNumber}
                        </span>
                      )}
                      <span className="font-bold text-[#112B44]">{report.ticketCode}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(report.ticketCode)}
                        aria-label={`Salin kode tiket ${report.ticketCode}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[#64748B]"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={2.2} aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" strokeWidth={1.85} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <StatusIndicator status={report.status} compact variant="badge" />
                  </div>

                  <div className="space-y-1">
                    <h3 className="m-0 text-[14.5px] font-bold leading-snug text-[#112B44]">
                      {report.title}
                    </h3>
                    <p className="m-0 flex items-center gap-1.5 text-[12.5px] text-[#64748B]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                      <span>
                        {vil ? `${vil}${dist ? `, Kec. ${dist}` : ''}` : report.addressHint}
                      </span>
                    </p>
                    <p className="m-0 text-[12.5px] text-[#64748B]">
                      {cat?.shortName ?? 'Umum'}
                      {showUnitColumn && unit ? ` · ${unit}` : ''} · {shortDate}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {renderRowAction?.(report)}
                    <Link
                      to={`/tiket/${report.ticketCode}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-[13px] font-semibold text-[#112B44] no-underline shadow-2xs"
                    >
                      <span>Detail</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.85} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <Pagination
        currentPage={safePage}
        totalItems={filteredAndSorted.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
        itemLabel="laporan"
        resetAction={hasActiveFilter ? { label: 'Reset filter', onClick: resetFilters } : undefined}
      />
    </div>
  );
}
