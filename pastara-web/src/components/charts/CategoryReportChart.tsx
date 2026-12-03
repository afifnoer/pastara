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
import type { Category, Report } from '@/types/pastara';

interface CategoryReportChartProps {
  reports: Report[];
  categories: Category[];
  title?: string;
  subtitle?: string;
}

export function CategoryReportChart({
  reports,
  categories,
  title = 'Jumlah Laporan per Kategori',
  subtitle = 'Perbandingan jenis laporan yang masuk pada lingkup Anda.',
}: CategoryReportChartProps) {
  const data = useMemo(() => {
    const counts = new Map<string, number>();
    reports.forEach((r) => {
      counts.set(r.categoryId, (counts.get(r.categoryId) ?? 0) + 1);
    });
    return categories
      .map((cat) => ({
        id: cat.id,
        name: cat.shortName,
        fullName: cat.name,
        total: counts.get(cat.id) ?? 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [reports, categories]);

  const maxCount = Math.max(1, ...data.map((d) => d.total));

  return (
    <figure className="flex h-full flex-col rounded-xl border border-[#DCE3EC] bg-white p-5 sm:p-6">
      <figcaption className="mb-4">
        <h3 className="text-[18px] font-bold tracking-tight text-[#112B44]">{title}</h3>
        <p className="mt-1 text-[14px] text-[#5B687A]">{subtitle}</p>
      </figcaption>

      {reports.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#DCE3EC] bg-[#F4F7FA] p-8 text-center text-[15px] text-[#5B687A]">
          Belum ada laporan untuk ditampilkan pada grafik kategori.
        </div>
      ) : (
        <div className="h-[300px] w-full flex-1" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E8EDF3" />
              <XAxis
                type="number"
                allowDecimals={false}
                domain={[0, maxCount + 1]}
                tick={{ fill: '#5B687A', fontSize: 13 }}
                axisLine={{ stroke: '#DCE3EC' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={124}
                tick={{ fill: '#112B44', fontSize: 13, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F4F7FA' }}
                contentStyle={{
                  backgroundColor: '#112B44',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  padding: '8px 12px',
                }}
                labelStyle={{ color: '#E2E8F0', fontWeight: 700, marginBottom: '2px' }}
                formatter={(value) => [`${String(value)} laporan`, 'Jumlah']}
              />
              <Bar dataKey="total" radius={[0, 6, 6, 0]} maxBarSize={24}>
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.id}
                    fill={idx === 0 && entry.total > 0 ? '#0D986E' : '#112B44'}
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
