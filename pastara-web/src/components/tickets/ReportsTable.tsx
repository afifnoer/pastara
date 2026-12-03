import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, MapPin, Search } from 'lucide-react';
import { Input, Select } from '@/components/ui/Input';
import { StatusIndicator } from '@/components/ui/StatusIndicator';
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
  showUnitColumn = false,
  renderRowAction,
  selectedReportId,
}: ReportsTableProps) {
  const [query, setQuery] = useState('');
  const [statusGroup, setStatusGroup] = useState<StatusGroupKey>(defaultStatusGroup);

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

  return (
    <div className="space-y-4">
      {(showSearch || showStatusFilter) && (
        <div
          role="search"
          aria-label="Cari dan saring laporan"
          className="flex flex-col gap-3 rounded-xl border border-[#DCE3EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          {showSearch && (
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#425466]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode tiket, lokasi, atau isi laporan..."
                className="pl-10"
                aria-label="Cari laporan"
              />
            </div>
          )}

          {showStatusFilter && (
            <div className="w-full sm:w-64">
              <Select
                value={statusGroup}
                onChange={(e) => setStatusGroup(e.target.value as StatusGroupKey)}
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

      <div className="overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
        {filtered.length === 0 ? (
          <div className="space-y-3 p-10 text-center text-[15px] text-[#425466]">
            <p className="m-0">{emptyMessage}</p>
            {(query.trim() || statusGroup !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusGroup('ALL');
                }}
                className="min-h-[44px] rounded-lg border border-[#7B8FA6] bg-white px-4 text-[14px] font-semibold text-[#112B44] hover:bg-[#F4F7FA]"
              >
                Tampilkan Semua Laporan
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Fixed-fit desktop table: zero horizontal scrollbar */}
            <table className="hidden w-full table-fixed border-collapse text-left md:table">
              <thead>
                <tr className="border-b border-[#DCE3EC] bg-[#F4F7FA] text-[12px] font-bold tracking-wide text-[#425466] uppercase">
                  <th scope="col" className="w-[16%] px-3.5 py-3.5">
                    Kode &amp; Tanggal
                  </th>
                  <th scope="col" className="w-[33%] px-3.5 py-3.5">
                    Laporan &amp; Lokasi
                  </th>
                  <th scope="col" className="w-[18%] px-3.5 py-3.5">
                    {showUnitColumn ? 'Kategori & Dinas' : 'Kategori'}
                  </th>
                  <th scope="col" className="w-[15%] px-3.5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="w-[18%] px-3.5 py-3.5 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC] text-[14px] text-[#112B44]">
                {filtered.map((report) => {
                  const cat = catMap.get(report.categoryId);
                  const dist = distMap.get(report.districtId);
                  const vil = vilMap.get(report.villageId);
                  const unit = unitMap.get(report.opdUnitId);
                  const isSelected = selectedReportId === report.id;
                  const shortDate = formatWib(report.createdAt).split(',')[0];

                  return (
                    <tr
                      key={report.id}
                      className={isSelected ? 'bg-[#ECFDF5]' : 'hover:bg-[#F8FAFC]'}
                    >
                      <th
                        scope="row"
                        className="px-3.5 py-3.5 align-top font-mono text-[13px] font-bold text-[#112B44] tabular-nums"
                      >
                        <div className="break-all">{report.ticketCode}</div>
                        <div className="mt-1 font-sans text-[12px] font-normal text-[#5B687A]">
                          {shortDate}
                        </div>
                        {report.isSecret && (
                          <span className="mt-1 block font-sans text-[11px] font-semibold text-[#425466]">
                            Rahasia
                          </span>
                        )}
                      </th>

                      <td className="px-3.5 py-3.5 align-top">
                        <p className="m-0 line-clamp-2 break-words font-semibold leading-snug text-[#112B44]">
                          {report.title}
                        </p>
                        <p className="mt-1 mb-0 flex items-center gap-1 text-[12px] text-[#425466]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                          <span className="truncate">
                            {vil ? `${vil}${dist ? `, Kec. ${dist}` : ''}` : report.addressHint}
                          </span>
                        </p>
                        {(report.isSlaOverdue || report.isMilestoneOverdue) && (
                          <span className="mt-1.5 inline-block rounded bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                            Melewati batas waktu
                          </span>
                        )}
                      </td>

                      <td className="px-3.5 py-3.5 align-top">
                        <div className="text-[13px] font-semibold leading-snug text-[#112B44]">
                          {cat?.shortName ?? 'Umum'}
                        </div>
                        {showUnitColumn && (
                          <div className="mt-0.5 truncate text-[12px] text-[#5B687A]">
                            {unit ?? 'Unit Pemerintah'}
                          </div>
                        )}
                      </td>

                      <td className="px-3.5 py-3.5 align-top">
                        <StatusIndicator status={report.status} compact className="text-[13px]" />
                      </td>

                      <td className="px-3.5 py-3.5 align-middle text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {renderRowAction?.(report)}
                          <Link
                            to={`/tiket/${report.ticketCode}`}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#7B8FA6] bg-white px-3 text-[13px] font-semibold text-[#112B44] no-underline transition-colors hover:border-[#112B44] hover:bg-[#F4F7FA]"
                          >
                            <span>Detail</span>
                            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Stacked zero-scroll mobile view */}
            <div className="divide-y divide-[#DCE3EC] md:hidden">
              {filtered.map((report) => {
                const cat = catMap.get(report.categoryId);
                const dist = distMap.get(report.districtId);
                const vil = vilMap.get(report.villageId);
                const unit = unitMap.get(report.opdUnitId);
                const shortDate = formatWib(report.createdAt).split(',')[0];

                return (
                  <article key={report.id} className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[13px] font-bold text-[#112B44] tabular-nums">
                        {report.ticketCode}
                      </span>
                      <StatusIndicator status={report.status} compact />
                    </div>

                    <div className="space-y-1">
                      <h3 className="m-0 text-[15px] font-bold leading-snug text-[#112B44]">
                        {report.title}
                      </h3>
                      <p className="m-0 flex items-center gap-1.5 text-[13px] text-[#425466]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                        <span>
                          {vil ? `${vil}${dist ? `, Kec. ${dist}` : ''}` : report.addressHint}
                        </span>
                      </p>
                      <p className="m-0 text-[13px] text-[#5B687A]">
                        {cat?.shortName ?? 'Umum'}
                        {showUnitColumn && unit ? ` · ${unit}` : ''} · {shortDate}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {renderRowAction?.(report)}
                      <Link
                        to={`/tiket/${report.ticketCode}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#7B8FA6] bg-white px-4 text-[14px] font-semibold text-[#112B44] no-underline"
                      >
                        <span>Detail</span>
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        <div className="flex items-center justify-between border-t border-[#DCE3EC] bg-[#F4F7FA] px-4 py-3 text-[13px] text-[#425466]">
          <span className="tabular-nums">
            Menampilkan <strong className="text-[#112B44]">{filtered.length}</strong> dari{' '}
            <strong className="text-[#112B44]">{reports.length}</strong> laporan
          </span>
          {(statusGroup !== 'ALL' || query.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setStatusGroup('ALL');
                setQuery('');
              }}
              className="min-h-[36px] border-0 bg-transparent px-2 font-semibold text-[#077A57] hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
