import { useMemo, type ReactNode } from 'react';
import { CategoryReportChart } from '@/components/charts/CategoryReportChart';
import { ReportDailyTrendChart, ReportStatusDonutChart } from '@/components/charts/StatusTrendCharts';
import { MiniStatusMap } from '@/components/map/MiniStatusMap';
import { matchesStatusGroup } from '@/config/statuses';
import type { Category, Report } from '@/types/pastara';

interface RoleDashboardOverviewProps {
  reports: Report[];
  categories: Category[];
  heading: string;
  subheading: string;
  actionSlot?: ReactNode;
  onSelectMapReport?: (report: Report) => void;
}

export function RoleDashboardOverview({
  reports,
  categories,
  heading,
  subheading,
  actionSlot,
  onSelectMapReport,
}: RoleDashboardOverviewProps) {
  const counts = useMemo(() => {
    let notStarted = 0;
    let inProgress = 0;
    let waitingOrDisputed = 0;
    let done = 0;

    reports.forEach((r) => {
      if (matchesStatusGroup(r.status, 'NOT_STARTED')) notStarted += 1;
      else if (matchesStatusGroup(r.status, 'IN_PROGRESS')) inProgress += 1;
      else if (
        matchesStatusGroup(r.status, 'WAITING_CONFIRM') ||
        matchesStatusGroup(r.status, 'DISPUTED')
      ) {
        waitingOrDisputed += 1;
      } else if (matchesStatusGroup(r.status, 'DONE')) done += 1;
    });

    return { notStarted, inProgress, waitingOrDisputed, done };
  }, [reports]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-tight text-[#112B44]">{heading}</h2>
          <p className="mt-1 text-[15px] text-[#425466]">{subheading}</p>
        </div>
        {actionSlot && <div className="shrink-0">{actionSlot}</div>}
      </div>

      {/* Single hairline ledger strip */}
      <div className="grid grid-cols-2 divide-y divide-[#DCE3EC] overflow-hidden rounded-xl border border-[#DCE3EC] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" aria-hidden="true" />
            Belum Dikerjakan
          </div>
          <p className="mt-2 mb-0 font-mono text-[32px] font-extrabold tracking-tight text-[#112B44] tabular-nums">
            {counts.notStarted}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" aria-hidden="true" />
            Sedang Dikerjakan
          </div>
          <p className="mt-2 mb-0 font-mono text-[32px] font-extrabold tracking-tight text-[#112B44] tabular-nums">
            {counts.inProgress}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" aria-hidden="true" />
            Konfirmasi &amp; Diperiksa
          </div>
          <p className="mt-2 mb-0 font-mono text-[32px] font-extrabold tracking-tight text-[#112B44] tabular-nums">
            {counts.waitingOrDisputed}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#425466]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#077A57]" aria-hidden="true" />
            Sudah Selesai
          </div>
          <p className="mt-2 mb-0 font-mono text-[32px] font-extrabold tracking-tight text-[#077A57] tabular-nums">
            {counts.done}
          </p>
        </div>
      </div>

      {/* Row 1: Daily Trend Area Chart + Status Composition Donut Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ReportDailyTrendChart reports={reports} />
        </div>
        <div className="xl:col-span-5">
          <ReportStatusDonutChart reports={reports} />
        </div>
      </div>

      {/* Row 2: Category Bar Chart + Colored Mini Status Map */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CategoryReportChart reports={reports} categories={categories} />
        <MiniStatusMap reports={reports} onSelectReport={onSelectMapReport} />
      </div>
    </div>
  );
}
