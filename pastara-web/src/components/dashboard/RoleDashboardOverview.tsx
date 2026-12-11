import { useMemo, type ReactNode } from 'react';
import { ArrowUpRight, CheckCircle2, Clock, Inbox, Wrench } from 'lucide-react';
import { CategoryReportChart } from '@/components/charts/CategoryReportChart';
import { ReportDailyTrendChart, ReportStatusDonutChart } from '@/components/charts/StatusTrendCharts';
import { MiniStatusMap } from '@/components/map/MiniStatusMap';
import { matchesStatusGroup, type StatusGroupKey } from '@/config/statuses';
import type { Category, DashboardOverviewData, Report } from '@/types/pastara';

interface RoleDashboardOverviewProps {
  reports: Report[];
  categories: Category[];
  overview?: DashboardOverviewData | null;
  heading: string;
  subheading: string;
  actionSlot?: ReactNode;
  onSelectMapReport?: (report: Report) => void;
  onSelectMapTicketCode?: (ticketCode: string) => void;
  onSelectStatusGroup?: (group: StatusGroupKey) => void;
}

export function RoleDashboardOverview({
  reports,
  categories,
  overview,
  heading,
  subheading,
  actionSlot,
  onSelectMapReport,
  onSelectMapTicketCode,
  onSelectStatusGroup,
}: RoleDashboardOverviewProps) {
  const counts = useMemo(() => {
    if (overview) {
      return {
        notStarted: overview.kpiGroups.notStarted,
        inProgress: overview.kpiGroups.inProgress,
        waitingOrDisputed: overview.kpiGroups.waitingConfirmOrDisputed,
        done: overview.kpiGroups.done,
      };
    }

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
  }, [reports, overview]);

  const total = overview ? overview.totalReports : reports.length;
  const pct = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);

  const kpiCards = [
    {
      label: 'Belum Dikerjakan',
      group: 'NOT_STARTED' as StatusGroupKey,
      value: counts.notStarted,
      share: pct(counts.notStarted),
      icon: Inbox,
      iconWrap: 'bg-[#F1F5F9] text-[#475569]',
      barColor: '#64748B',
      valueColor: 'text-[#112B44]',
    },
    {
      label: 'Sedang Dikerjakan',
      group: 'IN_PROGRESS' as StatusGroupKey,
      value: counts.inProgress,
      share: pct(counts.inProgress),
      icon: Wrench,
      iconWrap: 'bg-[#FFF7ED] text-[#C2410C]',
      barColor: '#EA580C',
      valueColor: 'text-[#112B44]',
    },
    {
      label: 'Konfirmasi & Diperiksa',
      group: 'WAITING_CONFIRM' as StatusGroupKey,
      value: counts.waitingOrDisputed,
      share: pct(counts.waitingOrDisputed),
      icon: Clock,
      iconWrap: 'bg-[#FFFBEB] text-[#B45309]',
      barColor: '#D97706',
      valueColor: 'text-[#112B44]',
    },
    {
      label: 'Sudah Selesai',
      group: 'DONE' as StatusGroupKey,
      value: counts.done,
      share: pct(counts.done),
      icon: CheckCircle2,
      iconWrap: 'bg-[#ECFDF5] text-[#077A57]',
      barColor: '#077A57',
      valueColor: 'text-[#077A57]',
    },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Compact Section Subheader */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="m-0 text-[16px] font-bold tracking-[-0.015em] text-[#112B44]">
            {heading}
          </h2>
          <p className="mt-0.5 mb-0 text-[13.5px] text-[#64748B]">{subheading}</p>
        </div>
        {actionSlot && <div className="shrink-0">{actionSlot}</div>}
      </div>

      {/* 4 Minimalist SaaS KPI Cards (interactive drill-down when onSelectStatusGroup is provided) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const cardContent = (
            <>
              <div className="flex w-full items-start justify-between gap-3">
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#425466]">
                  <span>{card.label}</span>
                  {onSelectStatusGroup && (
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#112B44]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.iconWrap}`}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
              </div>

              <div className="w-full space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <p className={`m-0 font-mono text-[28px] font-extrabold leading-none tracking-tight ${card.valueColor}`}>
                    {card.value}
                  </p>
                  <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#64748B] ring-1 ring-[#E2E8F0]">
                    {card.share}%
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]" aria-hidden="true">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${card.share}%`, backgroundColor: card.barColor }}
                  />
                </div>
              </div>
            </>
          );

          if (onSelectStatusGroup) {
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onSelectStatusGroup(card.group)}
                aria-label={`Lihat daftar laporan: ${card.label} (${card.value})`}
                className="group admin-card flex flex-col justify-between gap-4 rounded-xl p-5 text-left transition-all hover:border-[#94A3B8] hover:shadow-[0_4px_14px_-6px_rgba(17,43,68,0.12)]"
              >
                {cardContent}
              </button>
            );
          }

          return (
            <div
              key={card.label}
              className="admin-card flex flex-col justify-between gap-4 rounded-xl p-5 transition-colors hover:border-[#CBD5E1]"
            >
              {cardContent}
            </div>
          );
        })}
      </div>

      {/* Row 1: Daily Trend Area Chart + Status Composition Donut Chart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ReportDailyTrendChart reports={reports} dailyTrend={overview?.dailyTrend} />
        </div>
        <div className="xl:col-span-5">
          <ReportStatusDonutChart
            reports={reports}
            countsByStatus={overview?.countsByStatus}
            totalReports={overview?.totalReports}
          />
        </div>
      </div>

      {/* Row 2: Category Bar Chart + Interactive Mini Status Map */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <CategoryReportChart
          reports={reports}
          categories={categories}
          byCategory={overview?.byCategory}
          totalReports={overview?.totalReports}
        />
        <MiniStatusMap
          reports={reports}
          mapPoints={overview?.mapPoints}
          onSelectReport={onSelectMapReport}
          onSelectTicketCode={onSelectMapTicketCode}
        />
      </div>
    </div>
  );
}
