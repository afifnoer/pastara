import { AlertTriangle, CalendarClock, Check, Scale, XCircle } from 'lucide-react';
import type { Report } from '@/types/pastara';
import { cn } from '@/lib/cn';

const STAGES = [
  { key: 'received', label: 'Diterima' },
  { key: 'verified', label: 'Verifikasi' },
  { key: 'progress', label: 'Pengerjaan' },
  { key: 'escrow', label: 'Escrow 72j' },
  { key: 'closed', label: 'Tuntas Fisik' },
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

/**
 * Horizontal visual lifecycle stepper showing exact state machine stage of a ticket.
 */
export function TicketLifecycleBar({ report }: { report: Report }) {
  const currentIdx = getStageIndex(report.status);
  const isApbd = report.status === 'BUDGET_SCHEDULED';
  const isDisputed = report.status === 'DISPUTED';
  const isReopened = report.status === 'REOPENED_BY_AUDIT';
  const isRejected = report.status === 'REJECTED';

  return (
    <div
      aria-label="Tahapan siklus hidup laporan"
      className="rounded-xl border border-[#DDE5EE] bg-[#F4F7FA] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono font-bold uppercase tracking-wider text-[#112B44]">
          Alur Resolusi Tiket
        </span>
        {isApbd && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EFF6FF] px-2.5 py-1 font-semibold text-[#1E40AF] ring-1 ring-[#BFDBFE]">
            <CalendarClock className="h-3.5 w-3.5" strokeWidth={2} />
            Jalur 2 · Terjadwal APBD {report.budgetSchedule?.fiscalYear ?? ''}
          </span>
        )}
        {isDisputed && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FEF2F2] px-2.5 py-1 font-semibold text-[#991B1B] ring-1 ring-[#FCA5A5]">
            <Scale className="h-3.5 w-3.5" strokeWidth={2} />
            Sengketa · Sidang Inspektorat
          </span>
        )}
        {isReopened && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FFF7ED] px-2.5 py-1 font-semibold text-[#9A3412] ring-1 ring-[#FDBA74]">
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
            Dikerjakan Ulang (Siklus #{report.currentCycle})
          </span>
        )}
        {isRejected && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 font-semibold text-[#334155] ring-1 ring-[#CBD5E1]">
            <XCircle className="h-3.5 w-3.5" strokeWidth={2} />
            Ditolak pada Tahap Verifikasi
          </span>
        )}
      </div>

      <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx || (idx === 4 && currentIdx === 4);
          const isCurrent = idx === currentIdx && idx !== 4;
          const stageLabel =
            idx === 1 && isApbd
              ? 'APBD'
              : idx === 3 && isDisputed
                ? 'Sengketa'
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
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors',
                    isCompleted
                      ? 'bg-[#0D986E] text-white'
                      : isCurrent
                        ? isDisputed
                          ? 'bg-[#DC2626] text-white ring-4 ring-[#FEE2E2]'
                          : isApbd
                            ? 'bg-[#2563EB] text-white ring-4 ring-[#DBEAFE]'
                            : 'bg-[#112B44] text-white ring-4 ring-[#112B44]/15'
                        : 'border border-[#CDD5E0] bg-white text-[#64748B]',
                  )}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
                </span>
                {idx < STAGES.length - 1 && (
                  <span
                    className={cn(
                      'h-[2.5px] flex-1 rounded-full',
                      idx < currentIdx ? 'bg-[#0D986E]' : 'bg-[#CDD5E0]',
                    )}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span
                className={cn(
                  'truncate text-[11px] font-semibold sm:text-xs',
                  isCompleted
                    ? 'text-[#077A57]'
                    : isCurrent
                      ? 'text-[#112B44]'
                      : 'text-[#64748B]',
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
