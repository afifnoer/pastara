import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { STATUS_FILTER_GROUPS, matchesStatusGroup } from '@/config/statuses';
import type { DashboardOverviewData, Report } from '@/types/pastara';

export function ReportStatusDonutChart({
  reports,
  countsByStatus,
  totalReports,
}: {
  reports: Report[];
  countsByStatus?: DashboardOverviewData['countsByStatus'];
  totalReports?: number;
}) {
  const effectiveTotal = totalReports ?? reports.length;

  const data = useMemo(() => {
    return STATUS_FILTER_GROUPS.filter((g) => g.key !== 'ALL')
      .map((g) => ({
        key: g.key,
        name: g.label,
        color: g.dotColor,
        value: countsByStatus
          ? g.statuses.reduce((sum, st) => sum + (countsByStatus[st] ?? 0), 0)
          : reports.filter((r) => matchesStatusGroup(r.status, g.key)).length,
      }))
      .filter((item) => item.value > 0);
  }, [reports, countsByStatus]);

  return (
    <figure className="admin-card m-0 flex h-full flex-col rounded-xl p-5">
      <figcaption className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#112B44]">
            Komposisi Status
          </h3>
          <p className="mt-0.5 mb-0 text-[13px] text-[#64748B]">
            Distribusi penanganan dari total {effectiveTotal} laporan.
          </p>
        </div>
        <span className="shrink-0 rounded-md bg-[#F8FAFC] px-2 py-1 font-mono text-[12px] font-semibold text-[#425466] ring-1 ring-[#E2E8F0] tabular-nums">
          {effectiveTotal} tiket
        </span>
      </figcaption>

      {data.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-[13.5px] text-[#64748B]">
          Belum ada data status laporan.
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 items-center gap-4 sm:grid-cols-12">
          <div className="h-[200px] sm:col-span-5" aria-label="Grafik komposisi status laporan">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {data.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#112B44',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    padding: '8px 12px',
                    boxShadow: '0 10px 24px -8px rgba(17,43,68,0.35)',
                  }}
                  formatter={(value) => [`${String(value)} laporan`, 'Jumlah']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="m-0 list-none space-y-2 p-0 text-[13px] sm:col-span-7">
            {data.map((item) => {
              const pct = Math.round((item.value / Math.max(1, effectiveTotal)) * 100);
              return (
                <li
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F8FAFC] tabular-nums"
                >
                  <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[#112B44]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[12.5px] font-semibold text-[#425466]">
                    {item.value}{' '}
                    <span className="font-normal text-[#64748B]">({pct}%)</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </figure>
  );
}

export function ReportDailyTrendChart({
  reports,
  dailyTrend,
}: {
  reports: Report[];
  dailyTrend?: DashboardOverviewData['dailyTrend'];
}) {
  const data = useMemo(() => {
    if (dailyTrend) {
      return dailyTrend.map((point) => {
        const parsed = new Date(`${point.date}T00:00:00+07:00`);
        const label = Number.isNaN(parsed.getTime())
          ? point.date
          : new Intl.DateTimeFormat('id-ID', {
              timeZone: 'Asia/Jakarta',
              day: '2-digit',
              month: 'short',
            }).format(parsed);
        return {
          sortKey: parsed.getTime(),
          label,
          masuk: point.incoming,
          selesai: point.completed,
        };
      });
    }

    const byDay = new Map<string, { sortKey: number; label: string; masuk: number; selesai: number }>();
    reports.forEach((r) => {
      const d = new Date(r.createdAt);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
      const curr = byDay.get(dayKey) ?? { sortKey: d.getTime(), label, masuk: 0, selesai: 0 };
      curr.masuk += 1;
      if (matchesStatusGroup(r.status, 'DONE')) curr.selesai += 1;
      byDay.set(dayKey, curr);
    });
    return Array.from(byDay.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-10);
  }, [reports, dailyTrend]);

  return (
    <figure className="admin-card m-0 flex h-full flex-col rounded-xl p-5">
      <figcaption className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#112B44]">
            Tren Laporan Harian
          </h3>
          <p className="mt-0.5 mb-0 text-[13px] text-[#64748B]">
            Perbandingan laporan masuk dan selesai menurut tanggal.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[12px] font-semibold text-[#425466]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#112B44]" aria-hidden="true" />
            Masuk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#077A57]" aria-hidden="true" />
            Selesai
          </span>
        </div>
      </figcaption>

      {data.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-[13.5px] text-[#64748B]">
          Belum ada riwayat harian laporan.
        </div>
      ) : (
        <div className="h-[235px] w-full min-w-0" aria-label="Grafik tren harian laporan">
          <ResponsiveContainer width="100%" height={235}>
            <AreaChart data={data} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#112B44',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  padding: '8px 12px',
                  boxShadow: '0 10px 24px -8px rgba(17,43,68,0.35)',
                }}
              />
              <Area
                type="monotone"
                dataKey="masuk"
                name="Laporan Masuk"
                stroke="#112B44"
                strokeWidth={2}
                fill="#112B44"
                fillOpacity={0.08}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="selesai"
                name="Sudah Selesai"
                stroke="#077A57"
                strokeWidth={2}
                fill="#077A57"
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  );
}
