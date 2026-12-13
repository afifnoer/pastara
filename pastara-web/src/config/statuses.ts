import type { TicketStatus } from '@/types/pastara';

export interface StatusConfig {
  label: string;
  shortLabel: string;
  dotColor: string;
  textColor: string;
  pinColor: string;
  statBucket:
    | 'TRANSIENT'
    | 'PENDING_VERIFY'
    | 'REJECTED'
    | 'BUDGET_SCHEDULED'
    | 'IN_PROGRESS'
    | 'PENDING_SIGN_OFF'
    | 'DISPUTED'
    | 'VERIFIED_PHYSICAL'
    | 'CLOSED_AUDIT';
  isFinal: boolean;
}

export type StatusGroupKey =
  | 'ALL'
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'WAITING_CONFIRM'
  | 'BUDGET'
  | 'DISPUTED'
  | 'DONE'
  | 'REJECTED';

export interface StatusGroupMeta {
  key: StatusGroupKey;
  label: string;
  dotColor: string;
  statuses: TicketStatus[];
}

/**
 * Unified plain-language grouping for tables, filters, and mini-map legends.
 */
export const STATUS_FILTER_GROUPS: StatusGroupMeta[] = [
  { key: 'ALL', label: 'Semua Status', dotColor: '#112B44', statuses: [] },
  {
    key: 'NOT_STARTED',
    label: 'Belum Dikerjakan',
    dotColor: '#64748B',
    statuses: ['SUBMITTED', 'ROUTED_TO_UNIT'],
  },
  {
    key: 'IN_PROGRESS',
    label: 'Sedang Dikerjakan',
    dotColor: '#EA580C',
    statuses: ['IN_PROGRESS', 'REOPENED_BY_AUDIT'],
  },
  {
    key: 'WAITING_CONFIRM',
    label: 'Menunggu Konfirmasi',
    dotColor: '#D97706',
    statuses: ['PENDING_CITIZEN_SIGN_OFF'],
  },
  {
    key: 'BUDGET',
    label: 'Masuk Anggaran',
    dotColor: '#2563EB',
    statuses: ['BUDGET_SCHEDULED'],
  },
  {
    key: 'DISPUTED',
    label: 'Perlu Diperiksa',
    dotColor: '#DC2626',
    statuses: ['DISPUTED'],
  },
  {
    key: 'DONE',
    label: 'Sudah Selesai',
    dotColor: '#077A57',
    statuses: ['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'],
  },
  {
    key: 'REJECTED',
    label: 'Ditolak',
    dotColor: '#334155',
    statuses: ['REJECTED'],
  },
];

export function matchesStatusGroup(
  status: TicketStatus,
  group: StatusGroupKey | 'ACTIVE',
): boolean {
  if (group === 'ALL') return true;
  if (group === 'ACTIVE') return !STATUS_CONFIG[status].isFinal;
  const meta = STATUS_FILTER_GROUPS.find((g) => g.key === group);
  return meta ? meta.statuses.includes(status) : true;
}

/**
 * Aggregate per-status database counts into the plain-language status filter groups
 * used by ReportsTable quick-filter chips.
 */
export function buildStatusGroupCounts(
  countsByStatus?: Partial<Record<TicketStatus, number>>,
  totalReports?: number,
): Partial<Record<StatusGroupKey, number>> | undefined {
  if (!countsByStatus) return undefined;
  const sum = (statuses: TicketStatus[]) =>
    statuses.reduce((acc, st) => acc + (countsByStatus[st] ?? 0), 0);

  const computedTotal =
    totalReports ??
    Object.values(countsByStatus).reduce((acc, n) => acc + (typeof n === 'number' ? n : 0), 0);

  const result: Partial<Record<StatusGroupKey, number>> = { ALL: computedTotal };
  for (const group of STATUS_FILTER_GROUPS) {
    if (group.key === 'ALL') continue;
    result[group.key] = sum(group.statuses);
  }
  return result;
}

export function countReportsByStatusGroup(
  reports: ReadonlyArray<{ status: TicketStatus }>,
): Partial<Record<StatusGroupKey, number>> {
  const result: Partial<Record<StatusGroupKey, number>> = { ALL: reports.length };
  for (const group of STATUS_FILTER_GROUPS) {
    if (group.key === 'ALL') continue;
    result[group.key] = reports.filter((r) => group.statuses.includes(r.status)).length;
  }
  return result;
}

/**
 * Single source of truth for all 11 ticket statuses (PRD_Pastara.pdf Bab 4.4).
 * All labels use plain everyday Indonesian (NFR-014) and WCAG 2.1 AA text colors.
 */
export const STATUS_CONFIG: Record<TicketStatus, StatusConfig> = {
  SUBMITTED: {
    label: 'Laporan Masuk',
    shortLabel: 'Masuk',
    dotColor: '#64748B',
    textColor: '#334155',
    pinColor: '#64748B',
    statBucket: 'TRANSIENT',
    isFinal: false,
  },
  ROUTED_TO_UNIT: {
    label: 'Belum Dikerjakan',
    shortLabel: 'Belum Dikerjakan',
    dotColor: '#64748B',
    textColor: '#334155',
    pinColor: '#64748B',
    statBucket: 'PENDING_VERIFY',
    isFinal: false,
  },
  REJECTED: {
    label: 'Ditolak',
    shortLabel: 'Ditolak',
    dotColor: '#334155',
    textColor: '#1E293B',
    pinColor: '#334155',
    statBucket: 'REJECTED',
    isFinal: true,
  },
  BUDGET_SCHEDULED: {
    label: 'Masuk Anggaran (APBD)',
    shortLabel: 'Masuk Anggaran',
    dotColor: '#2563EB',
    textColor: '#1E40AF',
    pinColor: '#2563EB',
    statBucket: 'BUDGET_SCHEDULED',
    isFinal: false,
  },
  IN_PROGRESS: {
    label: 'Sedang Dikerjakan',
    shortLabel: 'Dikerjakan',
    dotColor: '#EA580C',
    textColor: '#9A3412',
    pinColor: '#EA580C',
    statBucket: 'IN_PROGRESS',
    isFinal: false,
  },
  PENDING_CITIZEN_SIGN_OFF: {
    label: 'Menunggu Konfirmasi Warga',
    shortLabel: 'Konfirmasi Warga',
    dotColor: '#D97706',
    textColor: '#92400E',
    pinColor: '#D97706',
    statBucket: 'PENDING_SIGN_OFF',
    isFinal: false,
  },
  DISPUTED: {
    label: 'Diperiksa Inspektorat',
    shortLabel: 'Diperiksa',
    dotColor: '#DC2626',
    textColor: '#991B1B',
    pinColor: '#DC2626',
    statBucket: 'DISPUTED',
    isFinal: false,
  },
  REOPENED_BY_AUDIT: {
    label: 'Dikerjakan Ulang',
    shortLabel: 'Kerjakan Ulang',
    dotColor: '#C2410C',
    textColor: '#9A3412',
    pinColor: '#C2410C',
    statBucket: 'IN_PROGRESS',
    isFinal: false,
  },
  VERIFIED_CLOSED: {
    label: 'Selesai (Disetujui Warga)',
    shortLabel: 'Sudah Selesai',
    dotColor: '#077A57',
    textColor: '#065F46',
    pinColor: '#077A57',
    statBucket: 'VERIFIED_PHYSICAL',
    isFinal: true,
  },
  AUTO_VERIFIED_CLOSED: {
    label: 'Selesai Otomatis (72 Jam)',
    shortLabel: 'Selesai Otomatis',
    dotColor: '#15803D',
    textColor: '#166534',
    pinColor: '#15803D',
    statBucket: 'VERIFIED_PHYSICAL',
    isFinal: true,
  },
  CLOSED_BY_AUDIT: {
    label: 'Selesai (Putusan Inspektorat)',
    shortLabel: 'Selesai Inspektorat',
    dotColor: '#166534',
    textColor: '#14532D',
    pinColor: '#166534',
    statBucket: 'CLOSED_AUDIT',
    isFinal: true,
  },
};

export const ACTIVE_NON_FINAL_STATUSES: TicketStatus[] = [
  'SUBMITTED',
  'ROUTED_TO_UNIT',
  'BUDGET_SCHEDULED',
  'IN_PROGRESS',
  'PENDING_CITIZEN_SIGN_OFF',
  'DISPUTED',
  'REOPENED_BY_AUDIT',
];

export const REJECTION_REASONS = [
  { code: 'HOAX', label: 'Hoaks / Tidak Sesuai Fakta' },
  { code: 'OUT_OF_JURISDICTION', label: 'Di Luar Kewenangan Pemkab' },
  { code: 'INCOMPLETE', label: 'Laporan Tidak Lengkap' },
  { code: 'OTHER', label: 'Lainnya' },
] as const;
