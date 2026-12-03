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
  emptyMessage = 'Belum ada laporan yang sesuai dengan filter ini.',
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
        <search
          aria-label="Cari dan saring laporan"
          className="flex flex-col gap-3 rounded-xl border border-[#DCE3EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          {showSearch && (
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B687A]"
                strokeWidth={1.75}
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
        </search>
      )}

      <div className="civic-table-wrap overflow-x-auto rounded-xl border border-[#DCE3EC] bg-white">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-[15px] text-[#5B687A]">{emptyMessage}</div>
        ) : (
          <table className="civic-table w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#DCE3EC] bg-[#F4F7FA] text-[13px] font-bold tracking-wide text-[#475569] uppercase">
                <th scope="col" className="px-4 py-3.5">
                  Kode Tiket
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Laporan &amp; Lokasi
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Kategori
                </th>
                {showUnitColumn && (
                  <th scope="col" className="px-4 py-3.5">
                    Dinas / Unit
                  </th>
                )}
                <th scope="col" className="px-4 py-3.5">
                  Status
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Tanggal
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EDF3] text-[15px] text-[#0F1E2E]">
              {filtered.map((report) => {
                const cat = catMap.get(report.categoryId);
                const dist = distMap.get(report.districtId);
                const vil = vilMap.get(report.villageId);
                const unit = unitMap.get(report.opdUnitId);
                const isSelected = selectedReportId === report.id;

                return (
                  <tr
                    key={report.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#E6F7F1]/60' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <th
                      scope="row"
                      className="px-4 py-3.5 align-top font-mono text-[14px] font-semibold whitespace-nowrap text-[#112B44] tabular-nums"
                    >
                      {report.ticketCode}
                      {report.isSecret && (
                        <span className="mt-1 block text-[12px] font-sans font-medium text-[#5B687A]">
                          Laporan Rahasia
                        </span>
                      )}
                    </th>

                    <td className="max-w-[300px] px-4 py-3.5 align-top">
                      <p className="line-clamp-2 font-semibold text-[#0F1E2E]">{report.title}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#5B687A]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="truncate">
                          {vil ? `${vil}${dist ? `, Kec. ${dist}` : ''}` : report.addressHint}
                        </span>
                      </p>
                      {(report.isSlaOverdue || report.isMilestoneOverdue) && (
                        <span className="mt-1.5 inline-block rounded bg-[#FEF2F2] px-2 py-0.5 text-[12px] font-semibold text-[#991B1B]">
                          Melewati batas waktu
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top text-[14px] text-[#334155]">
                      {cat?.shortName ?? 'Umum'}
                    </td>

                    {showUnitColumn && (
                      <td className="px-4 py-3.5 align-top text-[14px] text-[#334155]">
                        {unit ?? 'Unit Pemerintah'}
                      </td>
                    )}

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <StatusIndicator status={report.status} compact />
                    </td>

                    <td className="px-4 py-3.5 align-top text-[14px] whitespace-nowrap text-[#5B687A] tabular-nums">
                      {formatWib(report.createdAt).split(',')[0]}
                    </td>

                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {renderRowAction?.(report)}
                        <Link
                          to={`/tiket/${report.ticketCode}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CDD5E0] bg-white px-3 text-[14px] font-semibold text-[#112B44] transition-colors hover:border-[#112B44] hover:bg-[#F4F7FA]"
                        >
                          Detail
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <div className="flex items-center justify-between border-t border-[#E8EDF3] bg-[#F8FAFC] px-4 py-2.5 text-[13px] text-[#5B687A]">
          <span className="tabular-nums">
            Menampilkan <strong className="text-[#112B44]">{filtered.length}</strong> dari{' '}
            <strong className="text-[#112B44]">{reports.length}</strong> laporan
          </span>
          {statusGroup !== 'ALL' && (
            <button
              type="button"
              onClick={() => {
                setStatusGroup('ALL');
                setQuery('');
              }}
              className="font-semibold text-[#077A57] hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
