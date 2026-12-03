import { AlertTriangle, CalendarClock, Check, Scale, XCircle } from 'lucide-react';
import type { Report } from '@/types/pastara';
import { cn } from '@/lib/cn';

const STAGES = [
  { key: 'received', label: 'Diterima' },
  { key: 'verified', label: 'Diperiksa' },
  { key: 'progress', label: 'Ditangani' },
  { key: 'confirm', label: 'Konfirmasi' },
  { key: 'closed', label: 'Selesai' },
] as const;

function getStageIndex(status: Report['status']): number {
  switch (status) {
    case 'SUBMITTED':
      return 0;
    case 'ROUTED_TO_UNIT':
    case 'BUDGET_SCHEDULED':
    case 'REJECTED':
      return 1;
    case 'IN_PROGRESS':
    case 'REOPENED_BY_AUDIT':
      return 2;
    case 'PENDING_CITIZEN_SIGN_OFF':
    case 'DISPUTED':
      return 3;
    case 'VERIFIED_CLOSED':
    case 'AUTO_VERIFIED_CLOSED':
    case 'CLOSED_BY_AUDIT':
      return 4;
  }
}

export function TicketLifecycleBar({ report }: { report: Report }) {
  const currentIdx = getStageIndex(report.status);
  const isApbd = report.status === 'BUDGET_SCHEDULED';
  const isDisputed = report.status === 'DISPUTED';
  const isReopened = report.status === 'REOPENED_BY_AUDIT';
  const isRejected = report.status === 'REJECTED';

  return (
    <div
      aria-label="Tahapan penanganan laporan"
      className="space-y-3 rounded-xl border border-[#DCE3EC] bg-[#F4F7FA] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="font-bold text-[#112B44]">Tahapan Penanganan Laporan</span>
        {isApbd && (
          <span className="inline-flex items-center gap-1.5 rounded bg-[#EFF6FF] px-2.5 py-1 font-semibold text-[#1E40AF]">
            <CalendarClock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Masuk Anggaran {report.budgetSchedule?.fiscalYear ?? ''}
          </span>
        )}
        {isDisputed && (
          <span className="inline-flex items-center gap-1.5 rounded bg-[#FEF2F2] px-2.5 py-1 font-semibold text-[#991B1B]">
            <Scale className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Diperiksa Inspektorat
          </span>
        )}
        {isReopened && (
          <span className="inline-flex items-center gap-1.5 rounded bg-[#FFF7ED] px-2.5 py-1 font-semibold text-[#9A3412]">
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Dikerjakan Ulang (Tahap {report.currentCycle})
          </span>
        )}
        {isRejected && (
          <span className="inline-flex items-center gap-1.5 rounded bg-white px-2.5 py-1 font-semibold text-[#112B44] ring-1 ring-[#DCE3EC]">
            <XCircle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Ditolak saat Pemeriksaan Awal
          </span>
        )}
      </div>

      <ol className="m-0 grid list-none grid-cols-5 gap-1.5 p-0 sm:gap-2">
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx || (idx === 4 && currentIdx === 4);
          const isCurrent = idx === currentIdx && idx !== 4;
          const stageLabel =
            idx === 1 && isApbd
              ? 'Anggaran'
              : idx === 3 && isDisputed
                ? 'Diperiksa'
                : stage.label;

          return (
            <li
              key={stage.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-bold',
                    isCompleted
                      ? 'bg-[#077A57] text-white'
                      : isCurrent
                        ? isDisputed
                          ? 'bg-[#DC2626] text-white'
                          : isApbd
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#112B44] text-white'
                        : 'border border-[#7B8FA6] bg-white text-[#425466]',
                  )}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
                </span>
                {idx < STAGES.length - 1 && (
                  <span
                    className={cn(
                      'h-[2px] flex-1',
                      idx < currentIdx ? 'bg-[#077A57]' : 'bg-[#CBD5E1]',
                    )}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span
                className={cn(
                  'text-[12px] font-semibold leading-tight',
                  isCompleted || isCurrent ? 'text-[#112B44]' : 'text-[#5B687A]',
                )}
              >
                {stageLabel}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
