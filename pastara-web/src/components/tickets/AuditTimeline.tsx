import { Lock } from 'lucide-react';
import { STATUS_CONFIG } from '@/config/statuses';
import { formatWib } from '@/lib/sla';
import type { AuditLog } from '@/types/pastara';

const ACTION_TITLES: Record<AuditLog['actionType'], string> = {
  SUBMITTED: 'Laporan warga diterima',
  ROUTED: 'Diteruskan otomatis ke unit kerja',
  REROUTED: 'Dialihkan ke unit berwenang',
  REJECTED: 'Laporan ditolak setelah verifikasi',
  ASSIGNED: 'Petugas lapangan ditugaskan',
  OFFICER_CHANGED: 'Petugas lapangan diganti',
  BUDGET_SCHEDULED: 'Dijadwalkan ke anggaran APBD',
  MILESTONE_UPDATED: 'Pembaruan milestone APBD',
  MILESTONE_OVERDUE: 'Peringatan keterlambatan milestone APBD',
  EXECUTION_STARTED: 'Eksekusi proyek APBD dimulai',
  PROGRESS_NOTE: 'Catatan progres lapangan',
  SLA_WARNING: 'Peringatan batas waktu SLA',
  SLA_OVERDUE: 'Batas waktu SLA terlewati',
  EVIDENCE_SUBMITTED: 'Bukti perbaikan diunggah (SLA dijeda)',
  CITIZEN_APPROVED: 'Disetujui tuntas oleh pelapor',
  CITIZEN_REJECTED: 'Klaim ditolak pelapor (masuk sengketa)',
  AUTO_VERIFIED: 'Ditutup otomatis setelah 72 jam',
  AUDIT_REOPENED: 'Putusan Inspektorat: Kerjakan ulang',
  AUDIT_CLOSED: 'Putusan Inspektorat: Klaim petugas sah',
  RATED: 'Penilaian mutu fisik diberikan',
  UPVOTED: 'Dukungan warga ditambahkan',
  USER_CREATED: 'Akun internal dibuat',
  USER_UPDATED: 'Data akun diperbarui',
  USER_DEACTIVATED: 'Akun dinonaktifkan',
  CATEGORY_UPDATED: 'Parameter kategori diperbarui',
  UNIT_UPDATED: 'Data unit kerja diperbarui',
};

export function AuditTimeline({ logs }: { logs: AuditLog[] }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-[#DDE5EE] pb-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#112B44]">
          Riwayat Penanganan
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#DDE5EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#425466]">
          <Lock className="h-3.5 w-3.5 text-[#077A57]" strokeWidth={1.75} aria-hidden="true" />
          Permanen
        </span>
      </div>

      <ol className="relative ml-2.5 space-y-6 border-l-2 border-[#DDE5EE] text-sm">
        {logs.map((entry) => {
          const dotColor = entry.toStatus
            ? STATUS_CONFIG[entry.toStatus].dotColor
            : '#112B44';
          return (
            <li key={entry.id} className="relative pl-5">
              <span
                className="absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[#F4F7FA]"
                style={{ backgroundColor: dotColor }}
                aria-hidden="true"
              />
              <div className="font-semibold text-[#112B44]">
                {ACTION_TITLES[entry.actionType]}
              </div>
              <div className="mt-0.5 font-mono text-xs text-[#64748B] tabular-nums">
                {formatWib(entry.createdAt)} · {entry.actorLabel}
              </div>
              {entry.note && (
                <p className="mt-1.5 text-[13px] text-[#425466] leading-relaxed">{entry.note}</p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
