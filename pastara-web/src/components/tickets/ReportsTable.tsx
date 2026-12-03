import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Inbox, Lock, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
import { EmptyState } from '@/components/ui/Tabs';
import {
  STATUS_FILTER_GROUPS,
  matchesStatusGroup,
  type StatusGroupKey,
} from '@/config/statuses';
import { formatWib } from '@/lib/sla';
import type { Category, District, OpdUnit, Report, Village } from '@/types/pastara';

interface ReportsTableProps {
  reports: Report[];
  categories: Category[];
  districts?: District[];
  villages?: Village[];
  units?: OpdUnit[];
  emptyMessage?: string;
  showSearch?: boolean;
  showStatusFilter?: boolean;
  defaultStatusGroup?: StatusGroupKey;
  defaultPageSize?: number;
  showUnitColumn?: boolean;
  renderRowAction?: (report: Report) => ReactNode;
  selectedReportId?: string | null;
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
  defaultStatusGroup = 'ALL',
  defaultPageSize = 10,
  showUnitColumn = false,
  renderRowAction,
  selectedReportId,
}: ReportsTableProps) {
  const [query, setQuery] = useState('');
  const [statusGroup, setStatusGroup] = useState<StatusGroupKey>(defaultStatusGroup);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const distMap = useMemo(() => new Map(districts.map((d) => [d.id, d.name])), [districts]);
  const vilMap = useMemo(() => new Map(villages.map((v) => [v.id, v.name])), [villages]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u.name])), [units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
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
  }, [reports, query, statusGroup, catMap, distMap, vilMap, unitMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const hasActiveFilter = statusGroup !== 'ALL' || query.trim() !== '';

  const resetFilters = () => {
    setQuery('');
    setStatusGroup('ALL');
    setPage(1);
  };

  return (
    <div className="admin-card overflow-hidden rounded-xl">
      {(showSearch || showStatusFilter) && (
        <div
          role="search"
          aria-label="Cari dan saring laporan"
          className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          {showSearch && (
            <div className="relative flex-1 sm:max-w-md">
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

          {showStatusFilter && (
            <div className="w-full sm:w-60">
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
        </div>
      )}

      {filtered.length === 0 ? (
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
                <th scope="col" className="w-[16%] px-4 py-3">
                  Kode &amp; Tanggal
                </th>
                <th scope="col" className="w-[33%] px-3.5 py-3">
                  Laporan &amp; Lokasi
                </th>
                <th scope="col" className="w-[17%] px-3.5 py-3">
                  {showUnitColumn ? 'Kategori & Dinas' : 'Kategori'}
                </th>
                <th scope="col" className="w-[17%] px-3.5 py-3">
                  Status
                </th>
                <th scope="col" className="w-[17%] px-4 py-3 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6] text-[13.5px] text-[#112B44]">
              {paginated.map((report) => {
                const cat = catMap.get(report.categoryId);
                const dist = distMap.get(report.districtId);
                const vil = vilMap.get(report.villageId);
                const unit = unitMap.get(report.opdUnitId);
                const isSelected = selectedReportId === report.id;
                const shortDate = formatWib(report.createdAt).split(',')[0];

                return (
                  <tr
                    key={report.id}
                    className={
                      isSelected
                        ? 'bg-[#ECFDF5]/60 transition-colors'
                        : 'transition-colors hover:bg-[#F8FAFC]'
                    }
                  >
                    <th
                      scope="row"
                      className="px-4 py-3.5 align-top font-mono text-[12.5px] font-bold text-[#112B44] tabular-nums"
                    >
                      <div className="break-all">{report.ticketCode}</div>
                      <div className="mt-1 font-sans text-[12px] font-normal text-[#64748B]">
                        {shortDate}
                      </div>
                      {report.isSecret && (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#425466]">
                          <Lock className="h-3 w-3" strokeWidth={1.85} aria-hidden="true" />
                          Rahasia
                        </span>
                      )}
                    </th>

                    <td className="px-3.5 py-3.5 align-top">
                      <p className="m-0 line-clamp-2 break-words font-semibold leading-snug text-[#112B44]">
                        {report.title}
                      </p>
                      <p className="mt-1 mb-0 flex items-center gap-1.5 text-[12.5px] text-[#64748B]">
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
                    </td>

                    <td className="px-3.5 py-3.5 align-top">
                      <div className="text-[13px] font-semibold leading-snug text-[#112B44]">
                        {cat?.shortName ?? 'Umum'}
                      </div>
                      {showUnitColumn && (
                        <div className="mt-0.5 truncate text-[12px] text-[#64748B]">
                          {unit ?? 'Unit Pemerintah'}
                        </div>
                      )}
                    </td>

                    <td className="px-3.5 py-3.5 align-top">
                      <StatusIndicator status={report.status} compact variant="badge" />
                    </td>

                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {renderRowAction?.(report)}
                        <Link
                          to={`/tiket/${report.ticketCode}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] font-semibold text-[#112B44] no-underline shadow-2xs transition-colors hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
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
            {paginated.map((report) => {
              const cat = catMap.get(report.categoryId);
              const dist = distMap.get(report.districtId);
              const vil = vilMap.get(report.villageId);
              const unit = unitMap.get(report.opdUnitId);
              const shortDate = formatWib(report.createdAt).split(',')[0];

              return (
                <article key={report.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[12.5px] font-bold text-[#112B44] tabular-nums">
                      {report.ticketCode}
                    </span>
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
        totalItems={filtered.length}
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
