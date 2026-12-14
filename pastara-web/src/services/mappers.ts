import { DEFAULT_CATEGORIES } from '@/config/categories';
import { CILACAP_BOUNDS, DEFAULT_DISTRICTS } from '@/config/regions';
import type {
  AdminLocationDistrict,
  AppNotification,
  AuditActionType,
  AuditLog,
  BudgetMilestone,
  BudgetSchedule,
  Category,
  DashboardOverviewData,
  DisputeDecision,
  DisputeRecord,
  District,
  GlobalStats,
  IssueType,
  OpdScorecardRow,
  OpdUnit,
  PhotoType,
  RatingRecord,
  Report,
  ReportPhoto,
  ResolutionTrack,
  SlaZone,
  TicketStatus,
  UnitLevel,
  User,
  UserRole,
  Village,
} from '@/types/pastara';

/* ------------------------------------------------------------------ */
/* Raw API Shapes (snake_case from Laravel 13 pastara-api Resources)  */
/* ------------------------------------------------------------------ */

export interface RawUserResource {
  id: number | string;
  name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  role: Exclude<UserRole, 'GUEST'>;
  opd_unit_id?: number | string | null;
  is_active: boolean;
  created_at?: string | null;
}

export interface RawOpdUnitResource {
  id: number | string;
  code: string;
  name: string;
  level: UnitLevel;
  description?: string | null;
  village_id?: number | string | null;
  users_count?: number;
  reports_count?: number;
  active_reports_count?: number;
  completed_reports_count?: number;
  is_active?: boolean;
}

export interface RawCategoryResource {
  id: number | string;
  code: string;
  name: string;
  short_name?: string | null;
  description?: string | null;
  default_opd_unit_id?: number | string | null;
  route_by_district?: boolean;
  default_sla_hours: number;
  issue_type: IssueType;
  duplicate_radius_m: number;
  geotag_tolerance_m: number;
  recommend_secret?: boolean;
  is_active?: boolean;
}

export interface RawDistrictResource {
  id: number | string;
  code?: string;
  name: string;
  opd_unit_id?: number | string | null;
  opd_unit?: { id: number | string; code?: string; name: string; level?: string } | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export interface RawVillageResource {
  id: number | string;
  district_id: number | string;
  name: string;
  type?: 'DESA' | 'KELURAHAN';
  village_type?: 'DESA' | 'KELURAHAN';
}

export interface RawAdminLocationDistrict extends RawDistrictResource {
  villages?: RawVillageResource[];
}

export interface RawAuditItem {
  id: number | string;
  report_id?: number | string | null;
  report?: { id: number | string; ticket_code: string; title?: string } | null;
  actor_user_id?: number | string | null;
  actor?: { id: number | string; name?: string | null; email?: string | null; role?: string } | null;
  actor_role: UserRole | 'SYSTEM';
  actor_unit_name?: string | null;
  actor_label?: string | null;
  action_type: AuditActionType;
  from_status?: TicketStatus | null;
  to_status?: TicketStatus | null;
  note?: string | null;
  is_public_visible?: boolean;
  created_at: string;
}

export interface RawNotificationResource {
  id: number | string;
  type?: string;
  title: string;
  message: string;
  is_read?: boolean;
  read_at?: string | null;
  created_at: string;
  report?: { id: number | string; ticket_code: string; title?: string; status?: string } | null;
}

export interface RawPhotoEntry {
  id: number | string;
  sequence: number;
  url: string;
  thumbnail_url?: string | null;
  distance_from_report_m?: number | null;
  has_geotag_warning?: boolean;
}

export interface RawPhotosByCycle {
  cycle: number;
  before?: RawPhotoEntry[];
  after?: RawPhotoEntry[];
  progress?: RawPhotoEntry[];
  dispute?: RawPhotoEntry[];
}

export interface RawBudgetMilestone {
  id: number | string;
  quarter_label: string;
  progress_note: string;
  attachment_name?: string | null;
  attachment_url?: string | null;
  actor_label?: string | null;
  created_at: string;
}

export interface RawBudgetSchedule {
  fiscal_year: number;
  proposal_ref_number: string;
  target_quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  estimated_budget?: string | number | null;
  estimated_budget_numeric?: number | null;
  document_proof_name?: string | null;
  document_proof_url?: string | null;
  document_due_at: string;
  last_milestone_updated_at?: string | null;
  milestones?: RawBudgetMilestone[];
}

export interface RawDispute {
  id: number | string;
  cycle: number;
  citizen_reason: string;
  status: DisputeDecision;
  audit_notes?: string | null;
  reopen_sla_hours?: number | null;
  resolved_at?: string | null;
  created_at: string;
}

export interface RawRating {
  speed_score: number;
  physical_quality_score: number;
  comment?: string | null;
  created_at: string;
}

export interface RawReportResource {
  id: number | string;
  ticket_code: string;
  title: string;
  description_sanitized?: string | null;
  status: TicketStatus;
  resolution_track?: ResolutionTrack | null;
  current_cycle?: number;
  is_secret?: boolean;
  upvote_count?: number;
  has_upvoted?: boolean;
  is_own_report?: boolean;
  permissions?: {
    can_upvote: boolean;
    can_sign_off: boolean;
    can_rate: boolean;
  } | null;
  thumbnail_url?: string | null;
  before_photo_url?: string | null;
  after_photo_url?: string | null;
  after_thumbnail_url?: string | null;
  has_before_after_photos?: boolean;
  category?: {
    id: number | string;
    code?: string;
    name?: string;
    short_name?: string;
    issue_type?: IssueType;
  } | null;
  opd_unit?: {
    id: number | string;
    code?: string;
    name?: string;
    level?: UnitLevel;
  } | null;
  location?: {
    latitude: number;
    longitude: number;
    district?: { id: number | string; name?: string } | null;
    village?: { id: number | string; name?: string; type?: 'DESA' | 'KELURAHAN' } | null;
    address_detail?: string | null;
  } | null;
  // Flat fields present on /public/map-markers
  latitude?: number;
  longitude?: number;
  address_detail?: string | null;
  district?: { id: number | string; name?: string } | null;
  reporter?: {
    id?: number | string | null;
    name?: string | null;
  } | null;
  assigned_officer?: {
    id?: number | string | null;
    name?: string | null;
  } | null;
  sla?: {
    sla_hours_snapshot?: number | null;
    sla_started_at?: string | null;
    sla_cycle_started_at?: string | null;
    sla_paused_at?: string | null;
    sla_deadline_at?: string | null;
    sla_stopped_at?: string | null;
    sla_zone?: string | null;
    sla_remaining_seconds?: number | null;
    is_sla_overdue?: boolean;
    is_milestone_overdue?: boolean;
    is_late?: boolean;
  } | null;
  sla_zone?: string | null;
  sla_remaining_seconds?: number | null;
  is_sla_overdue?: boolean;
  is_milestone_overdue?: boolean;
  signoff?: {
    signoff_deadline_at?: string | null;
  } | null;
  geotag?: {
    geotag_warning?: boolean;
    geotag_distance_m?: number | null;
    geotag_tolerance_snapshot_m?: number | null;
  } | null;
  officer_action_note?: string | null;
  rejection_reason_code?: string | null;
  rejection_note?: string | null;
  photos_by_cycle?: RawPhotosByCycle[];
  budget_schedule?: RawBudgetSchedule | null;
  disputes?: RawDispute[];
  rating?: RawRating | null;
  audit_timeline?: RawAuditItem[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RawScorecardResponse {
  summary: {
    total_reports?: number;
    secret_reports?: number;
    valid_tickets: number;
    rejected_tickets: number;
    budget_scheduled_apbd: number;
    verified_closed_physical: number;
    closed_by_audit: number;
    pending_verification?: number;
    in_progress?: number;
    pending_sign_off?: number;
    disputed?: number;
    disputed_reports?: number;
    sla_overdue_reports?: number;
    milestone_overdue_reports?: number;
    active_tickets?: number;
    avg_compliance_score?: number | null;
  };
  opd_scorecard: Array<{
    opd_unit_id: number | string;
    code: string;
    name: string;
    level: UnitLevel;
    valid_tickets_count: number;
    rejected_count: number;
    budget_scheduled_count: number;
    physical_closed_count: number;
    closed_by_audit_count?: number;
    active_count?: number;
    disputed_count?: number;
    overdue_count: number;
    reopened_count: number;
    secret_count?: number;
    sla_compliance_rate: number | null;
    physical_resolution_rate: number | null;
    dispute_rate: number | null;
    quality_index: number | null;
    compliance_score: number | null;
  }>;
}

export interface RawDashboardOverviewResponse {
  scope: string;
  total_reports: number;
  kpi_groups: {
    not_started: number;
    in_progress: number;
    waiting_confirm_or_disputed: number;
    budget_scheduled: number;
    done: number;
    rejected: number;
  };
  counts_by_status: Record<TicketStatus, number>;
  daily_trend: Array<{
    date: string;
    incoming: number;
    completed: number;
  }>;
  by_category: Array<{
    category_id: number | string;
    code: string;
    name: string;
    short_name?: string | null;
    count: number;
  }>;
  map_points: Array<{
    id: number | string;
    ticket_code: string;
    title: string;
    status: TicketStatus;
    status_label: string;
    latitude: number;
    longitude: number;
  }>;
}

/* ------------------------------------------------------------------ */
/* Mapper Functions                                                   */
/* ------------------------------------------------------------------ */

function toSlaHours(hours?: number | null): 24 | 48 | 72 {
  if (hours === 24 || hours === 48 || hours === 72) return hours;
  return 72;
}

export function mapSlaZone(zone?: string | null): SlaZone {
  if (!zone) return 'NONE';
  if (zone === 'APBD_SCHEDULED') return 'APBD';
  if (
    zone === 'GREEN' ||
    zone === 'YELLOW' ||
    zone === 'RED' ||
    zone === 'PAUSED' ||
    zone === 'STOPPED' ||
    zone === 'APBD'
  ) {
    return zone;
  }
  return 'NONE';
}

export function mapUser(raw: RawUserResource): User {
  return {
    id: String(raw.id),
    name: raw.name,
    email: raw.email,
    phone: raw.phone ?? undefined,
    avatarUrl: raw.avatar_url ?? null,
    role: raw.role,
    opdUnitId: raw.opd_unit_id !== null && raw.opd_unit_id !== undefined ? String(raw.opd_unit_id) : null,
    isActive: Boolean(raw.is_active),
    createdAt: raw.created_at ?? new Date().toISOString(),
  };
}

export function mapOpdUnit(raw: RawOpdUnitResource): OpdUnit {
  return {
    id: String(raw.id),
    code: raw.code,
    name: raw.name,
    level: raw.level,
    description: raw.description ?? null,
    villageId: raw.village_id !== null && raw.village_id !== undefined ? String(raw.village_id) : null,
    usersCount: raw.users_count,
    reportsCount: raw.reports_count,
    activeReportsCount: raw.active_reports_count,
    completedReportsCount: raw.completed_reports_count,
    isActive: raw.is_active ?? true,
  };
}

export function mapCategory(raw: RawCategoryResource): Category {
  const fallback = DEFAULT_CATEGORIES.find((c) => c.code === raw.code);
  return {
    id: String(raw.id),
    code: raw.code,
    name: raw.name,
    shortName: raw.short_name?.trim() || fallback?.shortName || raw.name,
    description: raw.description ?? '',
    defaultUnitId:
      raw.default_opd_unit_id !== null && raw.default_opd_unit_id !== undefined
        ? String(raw.default_opd_unit_id)
        : '',
    routeByDistrict: raw.route_by_district,
    slaHours: toSlaHours(raw.default_sla_hours),
    issueType: raw.issue_type,
    duplicateRadiusMeters: Number(raw.duplicate_radius_m),
    geotagToleranceMeters: Number(raw.geotag_tolerance_m),
    recommendSecret: Boolean(raw.recommend_secret),
    isActive: raw.is_active ?? true,
  };
}

export function mapDistrict(raw: RawDistrictResource): District {
  const fallback = DEFAULT_DISTRICTS.find(
    (d) => d.name.toLowerCase() === raw.name.trim().toLowerCase(),
  );
  const lat =
    raw.latitude !== null && raw.latitude !== undefined && raw.latitude !== ''
      ? Number(raw.latitude)
      : (fallback?.lat ?? CILACAP_BOUNDS.center[0]);
  const lng =
    raw.longitude !== null && raw.longitude !== undefined && raw.longitude !== ''
      ? Number(raw.longitude)
      : (fallback?.lng ?? CILACAP_BOUNDS.center[1]);

  return {
    id: String(raw.id),
    code: raw.code,
    name: raw.name,
    opdUnitId: raw.opd_unit_id !== null && raw.opd_unit_id !== undefined ? String(raw.opd_unit_id) : null,
    lat,
    lng,
  };
}

export function mapVillage(raw: RawVillageResource): Village {
  const kind =
    raw.village_type === 'DESA' || raw.village_type === 'KELURAHAN'
      ? raw.village_type
      : raw.type === 'DESA' || raw.type === 'KELURAHAN'
        ? raw.type
        : 'DESA';

  return {
    id: String(raw.id),
    districtId: String(raw.district_id),
    name: raw.name,
    kind,
  };
}

export function mapAdminLocationDistrict(raw: RawAdminLocationDistrict): AdminLocationDistrict {
  const lat =
    raw.latitude !== null && raw.latitude !== undefined && raw.latitude !== ''
      ? Number(raw.latitude)
      : null;
  const lng =
    raw.longitude !== null && raw.longitude !== undefined && raw.longitude !== ''
      ? Number(raw.longitude)
      : null;

  return {
    id: String(raw.id),
    code: raw.code ?? '',
    name: raw.name,
    opdUnitId: raw.opd_unit_id !== null && raw.opd_unit_id !== undefined ? String(raw.opd_unit_id) : null,
    opdUnitName: raw.opd_unit?.name ?? null,
    lat: lat !== null && Number.isFinite(lat) ? lat : null,
    lng: lng !== null && Number.isFinite(lng) ? lng : null,
    villages: (raw.villages ?? []).map((v) => ({
      id: String(v.id),
      districtId: String(v.district_id),
      name: v.name,
      kind: v.village_type ?? v.type ?? 'DESA',
    })),
  };
}

function flattenPhotosByCycle(reportId: string, groups?: RawPhotosByCycle[]): ReportPhoto[] {
  if (!groups || groups.length === 0) return [];
  const photos: ReportPhoto[] = [];

  const pushGroup = (entries: RawPhotoEntry[] | undefined, type: PhotoType, cycle: number) => {
    if (!entries) return;
    for (const item of entries) {
      photos.push({
        id: String(item.id),
        reportId,
        type,
        cycle,
        sequence: item.sequence,
        url: item.url,
        distanceMeters: item.distance_from_report_m ?? null,
        geotagWarning: item.has_geotag_warning ?? false,
        uploadedAt: '',
      });
    }
  };

  for (const group of groups) {
    pushGroup(group.before, 'BEFORE', group.cycle);
    pushGroup(group.after, 'AFTER', group.cycle);
    pushGroup(group.progress, 'PROGRESS', group.cycle);
    pushGroup(group.dispute, 'DISPUTE', group.cycle);
  }

  return photos;
}

function mapBudgetSchedule(raw?: RawBudgetSchedule | null): BudgetSchedule | null {
  if (!raw) return null;

  const estimatedBudget =
    raw.estimated_budget_numeric !== undefined
      ? raw.estimated_budget_numeric
      : raw.estimated_budget !== null && raw.estimated_budget !== undefined && raw.estimated_budget !== ''
        ? Number(raw.estimated_budget)
        : null;

  const milestones: BudgetMilestone[] = (raw.milestones ?? []).map((m) => ({
    id: String(m.id),
    note: m.progress_note,
    documentName: m.attachment_name ?? null,
    documentUrl: m.attachment_url ?? null,
    quarterLabel: m.quarter_label,
    createdAt: m.created_at,
    actorLabel: m.actor_label ?? 'Admin Unit',
  }));

  return {
    fiscalYear: raw.fiscal_year,
    proposalRefNumber: raw.proposal_ref_number,
    targetQuarter: raw.target_quarter,
    estimatedBudget,
    documentProofName: raw.document_proof_name ?? null,
    documentProofUrl: raw.document_proof_url ?? null,
    documentDeadlineAt: raw.document_due_at,
    notes: '',
    milestones,
    scheduledAt: raw.last_milestone_updated_at ?? raw.document_due_at,
  };
}

function mapDisputes(reportId: string, rawList?: RawDispute[]): DisputeRecord[] {
  if (!rawList) return [];
  return rawList.map((d) => ({
    id: String(d.id),
    reportId,
    cycle: d.cycle,
    citizenReason: d.citizen_reason,
    raisedAt: d.created_at,
    decision: d.status,
    auditNotes: d.audit_notes ?? null,
    reopenHours:
      d.reopen_sla_hours === 24 || d.reopen_sla_hours === 48 || d.reopen_sla_hours === 72
        ? d.reopen_sla_hours
        : null,
    resolvedAt: d.resolved_at ?? null,
  }));
}

function mapRating(reportId: string, raw?: RawRating | null): RatingRecord | null {
  if (!raw) return null;
  return {
    reportId,
    speedScore: raw.speed_score,
    physicalQualityScore: raw.physical_quality_score,
    comment: raw.comment ?? undefined,
    createdAt: raw.created_at,
  };
}

export function mapAuditLog(raw: RawAuditItem, fallbackReportId?: string, fallbackTicketCode?: string): AuditLog {
  const actorLabel =
    raw.actor_label ||
    (raw.actor?.name
      ? raw.actor_unit_name
        ? `${raw.actor.name} · ${raw.actor_unit_name}`
        : `${raw.actor.name} (${raw.actor_role})`
      : raw.actor_unit_name
        ? `${raw.actor_role} · ${raw.actor_unit_name}`
        : raw.actor_role);

  return {
    id: String(raw.id),
    reportId:
      raw.report_id !== null && raw.report_id !== undefined
        ? String(raw.report_id)
        : raw.report?.id !== undefined
          ? String(raw.report.id)
          : (fallbackReportId ?? null),
    ticketCode: raw.report?.ticket_code ?? fallbackTicketCode ?? null,
    actorId: raw.actor_user_id !== null && raw.actor_user_id !== undefined ? String(raw.actor_user_id) : null,
    actorRole: raw.actor_role,
    actorLabel,
    actionType: raw.action_type,
    fromStatus: raw.from_status ?? null,
    toStatus: raw.to_status ?? null,
    note: raw.note ?? '',
    createdAt: raw.created_at,
    isInternal: raw.is_public_visible === false,
  };
}

export function mapReport(raw: RawReportResource, serverTimeIso?: string): Report {
  const reportId = String(raw.id);
  const createdAt = raw.created_at ?? new Date().toISOString();
  const updatedAt = raw.updated_at ?? createdAt;

  let photos = flattenPhotosByCycle(reportId, raw.photos_by_cycle);

  // Synthesize BEFORE/AFTER entries for card-level resources (/public/reports, /admin/reports, /map-markers)
  if (photos.length === 0) {
    const beforeUrl = raw.before_photo_url ?? raw.thumbnail_url ?? null;
    if (beforeUrl) {
      photos = [
        {
          id: `card-before-${reportId}`,
          reportId,
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: beforeUrl,
          uploadedAt: createdAt,
        },
      ];
    }
    const afterUrl = raw.after_photo_url ?? raw.after_thumbnail_url ?? null;
    if (afterUrl) {
      photos.push({
        id: `card-after-${reportId}`,
        reportId,
        type: 'AFTER',
        cycle: raw.current_cycle ?? 1,
        sequence: 1,
        url: afterUrl,
        uploadedAt: updatedAt,
      });
    }
  }

  const issueType: IssueType = raw.category?.issue_type ?? 'POINT';
  const latitude = raw.location?.latitude ?? raw.latitude ?? CILACAP_BOUNDS.center[0];
  const longitude = raw.location?.longitude ?? raw.longitude ?? CILACAP_BOUNDS.center[1];
  const districtId = raw.location?.district?.id ?? raw.district?.id ?? '';
  const villageId = raw.location?.village?.id ?? '';
  const addressHint = raw.location?.address_detail ?? raw.address_detail ?? '';

  const slaZone = mapSlaZone(raw.sla?.sla_zone ?? raw.sla_zone);
  const rawRemainingSeconds = raw.sla?.sla_remaining_seconds ?? raw.sla_remaining_seconds;
  const slaRemainingSeconds =
    typeof rawRemainingSeconds === 'number' && Number.isFinite(rawRemainingSeconds)
      ? rawRemainingSeconds
      : null;
  const synthesizedDeadlineAt =
    !raw.sla?.sla_deadline_at &&
    slaRemainingSeconds !== null &&
    (raw.status === 'IN_PROGRESS' || raw.status === 'REOPENED_BY_AUDIT')
      ? new Date(
          (serverTimeIso ? new Date(serverTimeIso).getTime() : Date.now()) +
            slaRemainingSeconds * 1000,
        ).toISOString()
      : null;

  return {
    id: reportId,
    ticketCode: raw.ticket_code,
    reporterId: raw.reporter?.id !== null && raw.reporter?.id !== undefined ? String(raw.reporter.id) : '',
    reporterName: raw.reporter?.name ?? (raw.is_secret ? 'Pelapor Rahasia' : 'Warga Pelapor'),
    isSecret: Boolean(raw.is_secret),
    categoryId: raw.category ? String(raw.category.id) : '',
    issueType,
    slaHours: toSlaHours(raw.sla?.sla_hours_snapshot),
    duplicateRadiusMeters: issueType === 'LINEAR' ? 750 : 200,
    geotagToleranceMeters: raw.geotag?.geotag_tolerance_snapshot_m ?? (issueType === 'LINEAR' ? 500 : 100),
    opdUnitId: raw.opd_unit ? String(raw.opd_unit.id) : '',
    assignedOfficerId:
      raw.assigned_officer?.id !== null && raw.assigned_officer?.id !== undefined
        ? String(raw.assigned_officer.id)
        : null,
    resolutionTrack: raw.resolution_track ?? null,
    status: raw.status,
    currentCycle: raw.current_cycle ?? 1,
    title: raw.title,
    descriptionSanitized: raw.description_sanitized ?? '',
    districtId: districtId !== '' ? String(districtId) : '',
    villageId: villageId !== '' ? String(villageId) : '',
    latitude: Number(latitude),
    longitude: Number(longitude),
    addressHint,
    upvoteCount: raw.upvote_count ?? 0,
    upvoterIds: [],
    watcherIds: [],
    hasUpvoted: raw.has_upvoted,
    isOwnReport: raw.is_own_report,
    permissions: raw.permissions
      ? {
          canUpvote: Boolean(raw.permissions.can_upvote),
          canSignOff: Boolean(raw.permissions.can_sign_off),
          canRate: Boolean(raw.permissions.can_rate),
        }
      : undefined,
    beforePhotoUrl: raw.before_photo_url ?? raw.thumbnail_url ?? null,
    afterPhotoUrl: raw.after_photo_url ?? null,
    afterThumbnailUrl: raw.after_thumbnail_url ?? null,
    hasBeforeAfterPhotos: raw.has_before_after_photos,
    slaStartedAt: raw.sla?.sla_started_at ?? null,
    slaCycleStartedAt: raw.sla?.sla_cycle_started_at ?? null,
    slaPausedAt: raw.sla?.sla_paused_at ?? null,
    slaDeadlineAt: raw.sla?.sla_deadline_at ?? synthesizedDeadlineAt,
    slaStoppedAt: raw.sla?.sla_stopped_at ?? null,
    slaZone,
    slaRemainingSeconds,
    signoffDeadlineAt: raw.signoff?.signoff_deadline_at ?? null,
    isSlaOverdue: Boolean(raw.sla?.is_sla_overdue ?? raw.is_sla_overdue),
    isMilestoneOverdue: Boolean(raw.sla?.is_milestone_overdue ?? raw.is_milestone_overdue),
    geotagWarning: Boolean(raw.geotag?.geotag_warning),
    isLate: Boolean(raw.sla?.is_late),
    rejectionReasonCode: raw.rejection_reason_code ?? null,
    rejectionNote: raw.rejection_note ?? null,
    budgetSchedule: mapBudgetSchedule(raw.budget_schedule),
    officerLastNote: raw.officer_action_note ?? null,
    photos,
    disputes: mapDisputes(reportId, raw.disputes),
    rating: mapRating(reportId, raw.rating),
    createdAt,
    updatedAt,
  };
}

export function mapNotification(raw: RawNotificationResource, userId = ''): AppNotification {
  return {
    id: String(raw.id),
    userId,
    reportId: raw.report ? String(raw.report.id) : null,
    ticketCode: raw.report?.ticket_code ?? null,
    title: raw.title,
    message: raw.message,
    isRead: Boolean(raw.is_read ?? raw.read_at !== null),
    createdAt: raw.created_at,
  };
}

export function mapScorecard(raw: RawScorecardResponse): {
  stats: GlobalStats;
  scorecards: OpdScorecardRow[];
} {
  const s = raw.summary;
  const stats: GlobalStats = {
    totalValid: s.valid_tickets,
    pendingVerification: s.pending_verification ?? 0,
    inProgress: s.in_progress ?? 0,
    budgetScheduled: s.budget_scheduled_apbd,
    pendingSignOff: s.pending_sign_off ?? 0,
    disputed: s.disputed ?? s.disputed_reports ?? 0,
    verifiedPhysical: s.verified_closed_physical,
    closedByAudit: s.closed_by_audit,
    rejected: s.rejected_tickets,
    avgComplianceScore: s.avg_compliance_score ?? null,
  };

  const scorecards: OpdScorecardRow[] = raw.opd_scorecard.map((row) => ({
    unitId: String(row.opd_unit_id),
    unitName: row.name,
    level: row.level,
    validTickets: row.valid_tickets_count,
    budgetScheduledCount: row.budget_scheduled_count,
    verifiedPhysicalCount: row.physical_closed_count,
    closedByAuditCount: row.closed_by_audit_count ?? 0,
    activeCount: row.active_count,
    disputedCount: row.disputed_count,
    overdueCount: row.overdue_count,
    reopenedCount: row.reopened_count,
    rejectedCount: row.rejected_count,
    secretCount: row.secret_count ?? 0,
    slaComplianceRate: row.sla_compliance_rate,
    physicalResolutionRate: row.physical_resolution_rate,
    disputeRate: row.dispute_rate,
    physicalQualityIndex: row.quality_index,
    complianceScore: row.compliance_score,
  }));

  return { stats, scorecards };
}

export function mapDashboardOverview(raw: RawDashboardOverviewResponse): DashboardOverviewData {
  return {
    scope: raw.scope,
    totalReports: raw.total_reports,
    kpiGroups: {
      notStarted: raw.kpi_groups.not_started,
      inProgress: raw.kpi_groups.in_progress,
      waitingConfirmOrDisputed: raw.kpi_groups.waiting_confirm_or_disputed,
      budgetScheduled: raw.kpi_groups.budget_scheduled,
      done: raw.kpi_groups.done,
      rejected: raw.kpi_groups.rejected,
    },
    countsByStatus: raw.counts_by_status,
    dailyTrend: raw.daily_trend,
    byCategory: raw.by_category.map((item) => ({
      categoryId: String(item.category_id),
      code: item.code,
      name: item.name,
      shortName: item.short_name?.trim() || item.name,
      count: item.count,
    })),
    mapPoints: raw.map_points.map((pt) => ({
      id: String(pt.id),
      ticketCode: pt.ticket_code,
      title: pt.title,
      status: pt.status,
      statusLabel: pt.status_label,
      latitude: Number(pt.latitude),
      longitude: Number(pt.longitude),
    })),
  };
}
