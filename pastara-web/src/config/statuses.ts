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

/**
 * Single source of truth for all 11 ticket statuses (PRD_Pastara.pdf Bab 4.4).
 * All labels use plain non-bureaucratic Indonesian (NFR-014) and WCAG 2.1 AA text colors.
 */
export const STATUS_CONFIG: Record<TicketStatus, StatusConfig> = {
  SUBMITTED: {
    label: 'Terkirim',
    shortLabel: 'Terkirim',
    dotColor: '#64748B',
    textColor: '#334155',
    pinColor: '#64748B',
    statBucket: 'TRANSIENT',
    isFinal: false,
  },
  ROUTED_TO_UNIT: {
    label: 'Menunggu Verifikasi',
    shortLabel: 'Verifikasi',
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
    label: 'Terjadwal Anggaran (APBD)',
    shortLabel: 'Terjadwal APBD',
    dotColor: '#2563EB',
    textColor: '#1E40AF',
    pinColor: '#2563EB',
    statBucket: 'BUDGET_SCHEDULED',
    isFinal: false,
  },
  IN_PROGRESS: {
    label: 'Dalam Pengerjaan',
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
    label: 'Sengketa — Ditinjau Inspektorat',
    shortLabel: 'Sengketa',
    dotColor: '#DC2626',
    textColor: '#991B1B',
    pinColor: '#DC2626',
    statBucket: 'DISPUTED',
    isFinal: false,
  },
  REOPENED_BY_AUDIT: {
    label: 'Dikerjakan Ulang (Putusan Audit)',
    shortLabel: 'Kerjakan Ulang',
    dotColor: '#C2410C',
    textColor: '#9A3412',
    pinColor: '#C2410C',
    statBucket: 'IN_PROGRESS',
    isFinal: false,
  },
  VERIFIED_CLOSED: {
    label: 'Tuntas — Dikonfirmasi Warga',
    shortLabel: 'Tuntas Fisik',
    dotColor: '#077A57',
    textColor: '#065F46',
    pinColor: '#077A57',
    statBucket: 'VERIFIED_PHYSICAL',
    isFinal: true,
  },
  AUTO_VERIFIED_CLOSED: {
    label: 'Tuntas — Otomatis (72 Jam)',
    shortLabel: 'Tuntas Otomatis',
    dotColor: '#15803D',
    textColor: '#166534',
    pinColor: '#15803D',
    statBucket: 'VERIFIED_PHYSICAL',
    isFinal: true,
  },
  CLOSED_BY_AUDIT: {
    label: 'Tuntas — Putusan Inspektorat',
    shortLabel: 'Ditutup Audit',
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
