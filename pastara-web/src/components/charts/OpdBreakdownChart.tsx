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

interface ChartRow {
  name: string;
  fullName: string;
  score: number;
  tuntas: number;
  aktif: number;
  apbd: number;
  sengketa: number;
  total: number;
}

function shortenUnitName(name: string): string {
  const normalized = name.trim();
  if (/pemerintah desa.*terpadu|pemdes.*terpadu|fallback wilayah/i.test(normalized)) {
    return 'Pemdes / Kelurahan';
  }
  if (/pekerjaan umum|dpupr/i.test(normalized)) {
    return 'DPUPR Cilacap';
  }
  if (/lingkungan hidup|\bdlh\b/i.test(normalized)) {
    return 'DLH Cilacap';
  }
  if (/perhubungan|dishub/i.test(normalized)) {
    return 'Dishub Cilacap';
  }
  if (/pendidikan.*kebudayaan|disdikbud/i.test(normalized)) {
    return 'Disdikbud Cilacap';
  }
  if (/inspektorat/i.test(normalized)) {
    return 'Inspektorat Daerah';
  }

  const cleaned = normalized
    .replace(/\s*\(Fallback Wilayah\)/gi, '')
    .replace(/\s*\(Unit Penanganan\)/gi, '')
    .replace(/\s*Kabupaten Cilacap/gi, '')
    .replace(/\s*Kab\.?\s*Cilacap/gi, '')
    .replace(/^Pemerintah Kecamatan\s+/i, 'Kec. ')
    .replace(/^Pemerintah Desa\s+/i, 'Pemdes ')
    .trim();

  if (cleaned.length <= 22) return cleaned;
  return `${cleaned.slice(0, 21).trimEnd()}…`;
}

function SingleLineYAxisTick(props: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const { x = 0, y = 0, payload } = props;
  const label = String(payload?.value ?? '');
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-10}
        y={0}
        dy={4}
        textAnchor="end"
        fill="#112B44"
        fontSize={13}
        fontWeight={600}
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
      >
        {label}
      </text>
    </g>
  );
}

function OpdTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ChartRow }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="max-w-[280px] rounded-xl border border-[#D8E0E8] bg-white px-3.5 py-3 text-[13px] text-[#112B44] shadow-[0_12px_28px_-8px_rgba(17,43,68,0.18)] tabular-nums">
      <div className="font-bold leading-snug text-[#112B44]">{row.fullName}</div>
      <div className="mt-1 mb-2.5 flex items-center justify-between gap-3 border-b border-[#EEF2F6] pb-2 text-[12px] text-[#64748B]">
        <span>Total {row.total} laporan</span>
        <span className="font-mono font-bold text-[#077A57]">Skor {row.score}/100</span>
      </div>
      <div className="space-y-1.5 text-[12.5px]">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#077A57]" />
            Tuntas Fisik
          </span>
          <span className="font-mono font-bold text-[#112B44]">{row.tuntas}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#EA580C]" />
            Proses &amp; Escrow
          </span>
          <span className="font-mono font-bold text-[#112B44]">{row.aktif}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#2563EB]" />
            Terjadwal APBD
          </span>
          <span className="font-mono font-bold text-[#112B44]">{row.apbd}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#DC2626]" />
            Sengketa / Audit
          </span>
          <span className="font-mono font-bold text-[#112B44]">{row.sengketa}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Honest Horizontal Stacked Bar Chart comparing Tuntas Fisik vs Aktif/Escrow vs Terjadwal APBD vs Sengketa.
 * Always wrapped in <figure> with accessible <figcaption> (Modern Web Guidance: accessibility).
 */
export function OpdBreakdownChart({
  scorecards,
  reports = [],
  maxUnits,
  height = 310,
  caption = 'Distribusi status penanganan laporan per unit kerja OPD dan pemerintah kecamatan Kabupaten Cilacap. Arahkan kursor pada batang grafik untuk melihat nama resmi lengkap dan rinciannya.',
}: OpdBreakdownChartProps) {
  const chartData = useMemo<ChartRow[]>(() => {
    const activeRows = scorecards
      .filter((s) => s.validTickets > 0)
      .slice(0, maxUnits ?? scorecards.length);

    return activeRows.map((row) => {
      if (row.activeCount !== undefined && row.disputedCount !== undefined) {
        const tuntas = row.verifiedPhysicalCount + (row.closedByAuditCount ?? 0);
        const aktif = row.activeCount;
        const apbd = row.budgetScheduledCount;
        const sengketa = row.disputedCount;
        return {
          name: shortenUnitName(row.unitName),
          fullName: row.unitName,
          score: row.complianceScore ?? 0,
          tuntas,
          aktif,
          apbd,
          sengketa,
          total: tuntas + aktif + apbd + sengketa,
        };
      }

      if (reports.length === 0) {
        const tuntas = (row.verifiedPhysicalCount ?? 0) + (row.closedByAuditCount ?? 0);
        const apbd = row.budgetScheduledCount ?? 0;
        const sengketa = row.disputedCount ?? row.reopenedCount ?? 0;
        const aktif = Math.max(0, row.validTickets - tuntas - apbd - sengketa);
        return {
          name: shortenUnitName(row.unitName),
          fullName: row.unitName,
          score: row.complianceScore ?? 0,
          tuntas,
          aktif,
          apbd,
          sengketa,
          total: Math.max(row.validTickets, tuntas + aktif + apbd + sengketa),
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
        total: unitReports.length,
      };
    });
  }, [scorecards, reports, maxUnits]);

  if (chartData.length === 0) return null;

  const computedHeight = Math.max(height, chartData.length * 54 + 44);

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

      <div style={{ width: '100%', height: computedHeight }} className="min-w-0">
        <ResponsiveContainer width="100%" height={computedHeight}>
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 8, right: 20, left: 8, bottom: 8 }}
            barSize={22}
            barCategoryGap="28%"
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
              width={162}
              interval={0}
              tick={<SingleLineYAxisTick />}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip cursor={{ fill: 'rgba(17, 43, 68, 0.04)' }} content={<OpdTooltip />} />
            <Bar dataKey="tuntas" name="Tuntas Fisik" stackId="a" fill="#077A57" isAnimationActive={false} />
            <Bar dataKey="aktif" name="Proses & Escrow" stackId="a" fill="#EA580C" isAnimationActive={false} />
            <Bar dataKey="apbd" name="Terjadwal APBD" stackId="a" fill="#2563EB" isAnimationActive={false} />
            <Bar dataKey="sengketa" name="Sengketa / Audit" stackId="a" fill="#DC2626" radius={[0, 4, 4, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <figcaption className="text-xs leading-relaxed text-[#64748B]">{caption}</figcaption>
    </figure>
  );
}
