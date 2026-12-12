import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Category, DashboardOverviewData, Report } from '@/types/pastara';

interface CategoryReportChartProps {
  reports: Report[];
  categories: Category[];
  byCategory?: DashboardOverviewData['byCategory'];
  totalReports?: number;
  title?: string;
  subtitle?: string;
}

export function CategoryReportChart({
  reports,
  categories,
  byCategory,
  totalReports,
  title = 'Distribusi per Kategori',
  subtitle = 'Jumlah laporan berdasarkan kategori masalah.',
}: CategoryReportChartProps) {
  const data = useMemo(() => {
    if (byCategory) {
      return [...byCategory]
        .map((item) => ({
          id: item.categoryId,
          name: item.shortName || item.name,
          total: item.count,
        }))
        .sort((a, b) => b.total - a.total);
    }

    const counts = new Map<string, number>();
    reports.forEach((r) => {
      counts.set(r.categoryId, (counts.get(r.categoryId) ?? 0) + 1);
    });
    return categories
      .map((cat) => ({
        id: cat.id,
        name: cat.shortName,
        total: counts.get(cat.id) ?? 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [reports, categories, byCategory]);

  const effectiveTotal = totalReports ?? (byCategory ? data.reduce((s, d) => s + d.total, 0) : reports.length);
  const maxCount = Math.max(1, ...data.map((d) => d.total));

  return (
    <figure className="admin-card m-0 flex h-full flex-col rounded-xl p-5">
      <figcaption className="mb-4">
        <h3 className="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#112B44]">{title}</h3>
        <p className="mt-0.5 mb-0 text-[13px] text-[#64748B]">{subtitle}</p>
      </figcaption>

      {effectiveTotal === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-[13.5px] text-[#64748B]">
          Belum ada laporan tercatat pada lingkup ini.
        </div>
      ) : (
        <div className="h-[280px] w-full min-w-0" aria-label={title}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EEF2F6" />
              <XAxis
                type="number"
                allowDecimals={false}
                domain={[0, maxCount + 1]}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={136}
                interval={0}
                tick={{ fill: '#112B44', fontSize: 12.5, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                contentStyle={{
                  backgroundColor: '#112B44',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  padding: '8px 12px',
                  boxShadow: '0 10px 24px -8px rgba(17,43,68,0.35)',
                }}
                labelStyle={{ color: '#D6E4F0', fontWeight: 700, marginBottom: '2px' }}
                formatter={(value) => [`${String(value)} laporan`, 'Jumlah']}
              />
              <Bar dataKey="total" radius={[0, 5, 5, 0]} maxBarSize={20} isAnimationActive={false}>
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.id}
                    fill={idx === 0 && entry.total > 0 ? '#077A57' : '#112B44'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  );
}
