import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { OpdScorecardRow, Report } from '@/types/pastara';

interface OpdBreakdownChartProps {
  scorecards: OpdScorecardRow[];
  reports?: Report[];
  maxUnits?: number;
  height?: number;
  caption?: string;
}

function shortenUnitName(name: string): string {
  return name
    .replace(' Kab. Cilacap', '')
    .replace(' (Unit Penanganan)', '')
    .replace('Pemdes / Kecamatan Terpadu', 'Pemdes Terpadu');
}

/**
 * Honest Horizontal Stacked Bar Chart comparing Tuntas Fisik vs Aktif/Escrow vs Terjadwal APBD vs Sengketa.
 * Always wrapped in <figure> with accessible <figcaption> (Modern Web Guidance: accessibility).
 */
export function OpdBreakdownChart({
  scorecards,
  reports = [],
  maxUnits,
  height = 290,
  caption = 'Distribusi status penanganan laporan per unit kerja OPD dan pemerintah desa Kabupaten Cilacap.',
}: OpdBreakdownChartProps) {
  const chartData = useMemo(() => {
    const activeRows = scorecards
      .filter((s) => s.validTickets > 0)
      .slice(0, maxUnits ?? scorecards.length);

    return activeRows.map((row) => {
      if (row.activeCount !== undefined && row.disputedCount !== undefined) {
        return {
          name: shortenUnitName(row.unitName),
          fullName: row.unitName,
          score: row.complianceScore ?? 0,
          tuntas: row.verifiedPhysicalCount + (row.closedByAuditCount ?? 0),
          aktif: row.activeCount,
          apbd: row.budgetScheduledCount,
          sengketa: row.disputedCount,
        };
      }

      const unitReports = reports.filter((r) => r.opdUnitId === row.unitId && r.status !== 'REJECTED');
      const tuntas = unitReports.filter(
        (r) =>
          r.status === 'VERIFIED_CLOSED' ||
          r.status === 'AUTO_VERIFIED_CLOSED' ||
          r.status === 'CLOSED_BY_AUDIT',
      ).length;
      const apbd = unitReports.filter((r) => r.status === 'BUDGET_SCHEDULED').length;
      const sengketa = unitReports.filter(
        (r) => r.status === 'DISPUTED' || r.status === 'REOPENED_BY_AUDIT',
      ).length;
      const aktif = Math.max(0, unitReports.length - tuntas - apbd - sengketa);

      return {
        name: shortenUnitName(row.unitName),
        fullName: row.unitName,
        score: row.complianceScore ?? 0,
        tuntas,
        aktif,
        apbd,
        sengketa,
      };
    });
  }, [scorecards, reports, maxUnits]);

  if (chartData.length === 0) return null;

  return (
    <figure className="m-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#077A57]" aria-hidden="true" />
            Tuntas Fisik
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#EA580C]" aria-hidden="true" />
            Proses &amp; Escrow
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#2563EB]" aria-hidden="true" />
            Terjadwal APBD (Terpisah)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#DC2626]" aria-hidden="true" />
            Sengketa / Audit
          </span>
        </div>
      </div>

      <div style={{ width: '100%', height }} className="min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            barSize={20}
          >
            <CartesianGrid strokeDasharray="3 4" horizontal={false} stroke="#E2E8F0" />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: '#D8E0E8' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={132}
              tick={{ fill: '#112B44', fontSize: 13, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(17, 43, 68, 0.04)' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #D8E0E8',
                borderRadius: '10px',
                fontSize: '13px',
                color: '#112B44',
                boxShadow: '0 10px 25px -5px rgba(17,43,68,0.12)',
              }}
            />
            <Bar dataKey="tuntas" name="Tuntas Fisik" stackId="a" fill="#077A57" radius={[0, 0, 0, 0]} />
            <Bar dataKey="aktif" name="Proses & Escrow" stackId="a" fill="#EA580C" />
            <Bar dataKey="apbd" name="Terjadwal APBD" stackId="a" fill="#2563EB" />
            <Bar dataKey="sengketa" name="Sengketa / Audit" stackId="a" fill="#DC2626" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <figcaption className="text-xs text-[#64748B] leading-relaxed">{caption}</figcaption>
    </figure>
  );
}
