import { PastaraApiError, type TicketStatus, type UserRole } from '@/types/pastara';

export type TransitionActorRole = UserRole | 'SYSTEM' | 'SECRET_TOKEN';

interface TransitionRule {
  id: string;
  from: TicketStatus;
  to: TicketStatus;
  allowedActors: TransitionActorRole[];
}

/**
 * Immutable State Machine Transition Table (PRD_Pastara.pdf Bab 4.4 TR-01..TR-13, BR-001, BR-002).
 * Any transition outside this table is rejected with HTTP 403 (unauthorized role) or HTTP 409 (invalid state).
 */
export const ALLOWED_TRANSITIONS: TransitionRule[] = [
  { id: 'TR-01', from: 'SUBMITTED', to: 'ROUTED_TO_UNIT', allowedActors: ['SYSTEM'] },
  { id: 'TR-02', from: 'ROUTED_TO_UNIT', to: 'ROUTED_TO_UNIT', allowedActors: ['ADMIN_UNIT'] },
  { id: 'TR-03', from: 'ROUTED_TO_UNIT', to: 'REJECTED', allowedActors: ['ADMIN_UNIT'] },
  { id: 'TR-04', from: 'ROUTED_TO_UNIT', to: 'IN_PROGRESS', allowedActors: ['ADMIN_UNIT'] },
  { id: 'TR-05', from: 'ROUTED_TO_UNIT', to: 'BUDGET_SCHEDULED', allowedActors: ['ADMIN_UNIT'] },
  { id: 'TR-06', from: 'BUDGET_SCHEDULED', to: 'IN_PROGRESS', allowedActors: ['ADMIN_UNIT'] },
  { id: 'TR-07', from: 'IN_PROGRESS', to: 'PENDING_CITIZEN_SIGN_OFF', allowedActors: ['PETUGAS'] },
  {
    id: 'TR-08',
    from: 'PENDING_CITIZEN_SIGN_OFF',
    to: 'VERIFIED_CLOSED',
    allowedActors: ['WARGA', 'SECRET_TOKEN'],
  },
  {
    id: 'TR-09',
    from: 'PENDING_CITIZEN_SIGN_OFF',
    to: 'DISPUTED',
    allowedActors: ['WARGA', 'SECRET_TOKEN'],
  },
  {
    id: 'TR-10',
    from: 'PENDING_CITIZEN_SIGN_OFF',
    to: 'AUTO_VERIFIED_CLOSED',
    allowedActors: ['SYSTEM'],
  },
  { id: 'TR-11', from: 'DISPUTED', to: 'REOPENED_BY_AUDIT', allowedActors: ['INSPEKTORAT'] },
  { id: 'TR-12', from: 'DISPUTED', to: 'CLOSED_BY_AUDIT', allowedActors: ['INSPEKTORAT'] },
  {
    id: 'TR-13',
    from: 'REOPENED_BY_AUDIT',
    to: 'PENDING_CITIZEN_SIGN_OFF',
    allowedActors: ['PETUGAS'],
  },
];

const INTERNAL_BLOCKED_FROM_CLOSING: TransitionActorRole[] = [
  'ADMIN_UNIT',
  'PETUGAS',
  'SUPER_ADMIN',
];

/**
 * Validates role authorization (HTTP 403) and transition validity (HTTP 409) per BR-001, BR-002, SR-006.
 */
export function assertValidTransition(
  from: TicketStatus,
  to: TicketStatus,
  actorRole: TransitionActorRole,
): TransitionRule {
  // Hard Escrow Guard (BR-001): internal roles can NEVER directly close a ticket
  if (
    (to === 'VERIFIED_CLOSED' || to === 'AUTO_VERIFIED_CLOSED') &&
    INTERNAL_BLOCKED_FROM_CLOSING.includes(actorRole)
  ) {
    throw new PastaraApiError(
      403,
      'ESCROW_CLOSURE_FORBIDDEN',
      'Anda tidak memiliki izin untuk menutup tiket secara sepihak.',
    );
  }

  // Super Admin is strictly barred from any ticket state transition (Bab 3.4)
  if (actorRole === 'SUPER_ADMIN') {
    throw new PastaraApiError(
      403,
      'FORBIDDEN_ROLE',
      'Anda tidak memiliki izin untuk mengubah status laporan.',
    );
  }

  const targetRules = ALLOWED_TRANSITIONS.filter((r) => r.to === to);
  const roleCanReachTarget = targetRules.some((r) => r.allowedActors.includes(actorRole));
  if (!roleCanReachTarget) {
    throw new PastaraApiError(
      403,
      'FORBIDDEN_ROLE',
      'Anda tidak memiliki izin untuk melakukan aksi ini.',
    );
  }

  const matched = ALLOWED_TRANSITIONS.find(
    (r) => r.from === from && r.to === to && r.allowedActors.includes(actorRole),
  );
  if (!matched) {
    throw new PastaraApiError(
      409,
      'INVALID_TRANSITION',
      'Status laporan telah berubah. Muat ulang halaman.',
    );
  }

  return matched;
}
