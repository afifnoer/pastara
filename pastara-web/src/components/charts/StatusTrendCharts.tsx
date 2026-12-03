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
import type { Report } from '@/types/pastara';

export function ReportStatusDonutChart({ reports }: { reports: Report[] }) {
  const data = useMemo(() => {
    return STATUS_FILTER_GROUPS.filter((g) => g.key !== 'ALL')
      .map((g) => ({
        key: g.key,
        name: g.label,
        color: g.dotColor,
        value: reports.filter((r) => matchesStatusGroup(r.status, g.key)).length,
      }))
      .filter((item) => item.value > 0);
  }, [reports]);

  return (
    <figure className="m-0 flex h-full flex-col rounded-xl border border-[#DCE3EC] bg-white p-5 sm:p-6">
      <figcaption className="mb-4">
        <h3 className="text-[18px] font-bold tracking-tight text-[#112B44]">
          Bagaimana komposisi status laporan saat ini?
        </h3>
        <p className="mt-1 text-[14px] text-[#425466]">
          Proporsi status penanganan dari total {reports.length} laporan pada lingkup ini.
        </p>
      </figcaption>

      {data.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#7B8FA6] bg-[#F4F7FA] p-8 text-center text-[15px] text-[#425466]">
          Belum ada data status laporan.
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 items-center gap-4 sm:grid-cols-12">
          <div className="h-[210px] sm:col-span-5" aria-label="Grafik komposisi status laporan">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {data.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#112B44',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    padding: '8px 12px',
                  }}
                  formatter={(value) => [`${String(value)} laporan`, 'Jumlah']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="m-0 list-none space-y-2.5 p-0 text-[13px] sm:col-span-7">
            {data.map((item) => {
              const pct = Math.round((item.value / Math.max(1, reports.length)) * 100);
              return (
                <li key={item.key} className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#112B44]">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[13px] font-bold text-[#425466]">
                    {item.value} ({pct}%)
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

export function ReportDailyTrendChart({ reports }: { reports: Report[] }) {
  const data = useMemo(() => {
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
  }, [reports]);

  return (
    <figure className="m-0 flex h-full flex-col rounded-xl border border-[#DCE3EC] bg-white p-5 sm:p-6">
      <figcaption className="mb-4">
        <h3 className="text-[18px] font-bold tracking-tight text-[#112B44]">
          Bagaimana tren laporan masuk dan selesai per hari?
        </h3>
        <p className="mt-1 text-[14px] text-[#425466]">
          Perbandingan laporan masuk (biru tua) dan sudah selesai (hijau) berdasarkan tanggal laporan.
        </p>
      </figcaption>

      {data.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#7B8FA6] bg-[#F4F7FA] p-8 text-center text-[15px] text-[#425466]">
          Belum ada riwayat harian laporan.
        </div>
      ) : (
        <div className="h-[240px] w-full flex-1" aria-label="Grafik tren harian laporan">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#425466', fontSize: 12 }}
                axisLine={{ stroke: '#DCE3EC' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#425466', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#112B44',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  padding: '8px 12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="masuk"
                name="Laporan Masuk"
                stroke="#112B44"
                strokeWidth={2.5}
                fill="#112B44"
                fillOpacity={0.12}
              />
              <Area
                type="monotone"
                dataKey="selesai"
                name="Sudah Selesai"
                stroke="#077A57"
                strokeWidth={2.5}
                fill="#077A57"
                fillOpacity={0.18}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  );
}
