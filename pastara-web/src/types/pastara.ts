export type UserRole =
  | 'GUEST'
  | 'WARGA'
  | 'ADMIN_UNIT'
  | 'PETUGAS'
  | 'INSPEKTORAT'
  | 'SUPER_ADMIN';

export type UnitLevel = 'OPD' | 'KECAMATAN' | 'INSPEKTORAT';

export type IssueType = 'POINT' | 'LINEAR';

export type ResolutionTrack = 'OPERATIONAL' | 'APBD';

export type TicketStatus =
  | 'SUBMITTED'
  | 'ROUTED_TO_UNIT'
  | 'REJECTED'
  | 'BUDGET_SCHEDULED'
  | 'IN_PROGRESS'
  | 'PENDING_CITIZEN_SIGN_OFF'
  | 'DISPUTED'
  | 'REOPENED_BY_AUDIT'
  | 'VERIFIED_CLOSED'
  | 'AUTO_VERIFIED_CLOSED'
  | 'CLOSED_BY_AUDIT';

export type SlaZone = 'GREEN' | 'YELLOW' | 'RED' | 'PAUSED' | 'STOPPED' | 'APBD' | 'NONE';

export type PhotoType = 'BEFORE' | 'AFTER' | 'PROGRESS' | 'DISPUTE';

export type DisputeDecision = 'PENDING' | 'REOPENED' | 'CLOSED';

export type AuditActionType =
  | 'SUBMITTED'
  | 'ROUTED'
  | 'REROUTED'
  | 'REJECTED'
  | 'ASSIGNED'
  | 'OFFICER_CHANGED'
  | 'BUDGET_SCHEDULED'
  | 'MILESTONE_UPDATED'
  | 'MILESTONE_OVERDUE'
  | 'EXECUTION_STARTED'
  | 'PROGRESS_NOTE'
  | 'SLA_WARNING'
  | 'SLA_OVERDUE'
  | 'EVIDENCE_SUBMITTED'
  | 'CITIZEN_APPROVED'
  | 'CITIZEN_REJECTED'
  | 'AUTO_VERIFIED'
  | 'AUDIT_REOPENED'
  | 'AUDIT_CLOSED'
  | 'RATED'
  | 'UPVOTED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_DEACTIVATED'
  | 'CATEGORY_UPDATED'
  | 'UNIT_UPDATED';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string | null;
  role: Exclude<UserRole, 'GUEST'>;
  opdUnitId: string | null;
  isActive: boolean;
  activeTasksCount?: number;
  createdAt: string;
}

export interface OpdUnit {
  id: string;
  code: string;
  name: string;
  level: UnitLevel;
  description?: string | null;
  villageId?: string | null;
  usersCount?: number;
  reportsCount?: number;
  activeReportsCount?: number;
  completedReportsCount?: number;
  isActive: boolean;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  defaultUnitId: string;
  routeByDistrict?: boolean;
  slaHours: 24 | 48 | 72;
  issueType: IssueType;
  duplicateRadiusMeters: number;
  geotagToleranceMeters: number;
  recommendSecret: boolean;
  isActive?: boolean;
}

export interface District {
  id: string;
  code?: string;
  name: string;
  opdUnitId?: string | null;
  lat: number;
  lng: number;
}

export interface Village {
  id: string;
  districtId: string;
  name: string;
  kind: 'DESA' | 'KELURAHAN';
}

export interface ReportPhoto {
  id: string;
  reportId: string;
  type: PhotoType;
  cycle: number;
  sequence: number;
  url: string;
  capturedLat?: number | null;
  capturedLng?: number | null;
  distanceMeters?: number | null;
  exifTimestamp?: string | null;
  geotagWarning?: boolean;
  isSimulatedAfterLight?: boolean;
  uploadedAt: string;
}

export interface BudgetMilestone {
  id: string;
  note: string;
  documentName?: string | null;
  documentUrl?: string | null;
  quarterLabel: string;
  createdAt: string;
  actorLabel: string;
}

export interface BudgetSchedule {
  fiscalYear: number;
  proposalRefNumber: string;
  targetQuarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  estimatedBudget?: number | null;
  documentProofName?: string | null;
  documentProofUrl?: string | null;
  documentDeadlineAt: string;
  notes: string;
  milestones: BudgetMilestone[];
  scheduledAt: string;
}

export interface DisputeRecord {
  id: string;
  reportId: string;
  cycle: number;
  citizenReason: string;
  raisedAt: string;
  decision: DisputeDecision;
  auditorId?: string | null;
  auditorLabel?: string | null;
  auditNotes?: string | null;
  reopenHours?: 24 | 48 | 72 | null;
  resolvedAt?: string | null;
}

export interface RatingRecord {
  reportId: string;
  speedScore: number;
  physicalQualityScore: number;
  comment?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  reportId: string | null;
  ticketCode?: string | null;
  actorId: string | null;
  actorRole: UserRole | 'SYSTEM';
  actorLabel: string;
  actionType: AuditActionType;
  fromStatus?: TicketStatus | null;
  toStatus?: TicketStatus | null;
  note: string;
  createdAt: string;
  isInternal?: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  reportId: string | null;
  ticketCode?: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReportPermissions {
  canUpvote: boolean;
  canSignOff: boolean;
  canRate: boolean;
}

export interface PhotoUploadItem {
  file?: File;
  previewUrl: string;
}

export interface PaginationMeta {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
}

export interface UpvoteResult {
  reportId: string;
  ticketCode: string;
  upvoteCount: number;
  isWatching: boolean;
}

export interface WatchResult {
  reportId: string;
  ticketCode: string;
  isWatching: boolean;
}

export interface RatingSubmissionResult {
  reportId: string;
  ticketCode: string;
  speedScore: number;
  physicalQualityScore: number;
  comment?: string;
  createdAt: string;
}

export type BackendStatusGroup =
  | 'ACTIVE'
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'WAITING_CONFIRM'
  | 'BUDGET'
  | 'DISPUTED'
  | 'DONE'
  | 'REJECTED';

export interface PublicReportsFilter {
  q?: string;
  categoryId?: string;
  status?: TicketStatus;
  statusGroup?: BackendStatusGroup;
  opdUnitId?: string;
  districtId?: string;
  overdueOnly?: boolean;
  hasAfterPhoto?: boolean;
  sortBy?: 'newest' | 'upvotes' | 'sla';
  page?: number;
  perPage?: number;
}

export interface CitizenReportsFilter {
  tab: 'mine' | 'watching';
  q?: string;
  statusGroup?: BackendStatusGroup;
  sort?: 'newest' | 'oldest';
  page?: number;
  perPage?: number;
}

export type UnitInboxTab =
  | 'verification'
  | 'in_progress'
  | 'apbd'
  | 'sign_off'
  | 'disputed'
  | 'closed'
  | 'rejected';

export interface UnitReportsFilter {
  tab?: UnitInboxTab;
  categoryId?: string;
  overdueOnly?: boolean;
  q?: string;
  sort?: 'newest' | 'oldest' | 'sla';
  page?: number;
  perPage?: number;
}

export interface OfficerTasksFilter {
  status?: 'active' | 'reopened' | 'history';
  q?: string;
  page?: number;
  perPage?: number;
}

export type InspectorateTabFilter = 'sla_overdue' | 'milestone_overdue' | 'disputed' | 'all';

export interface InspectorateReportsFilter {
  tab?: InspectorateTabFilter;
  opdUnitId?: string;
  categoryId?: string;
  q?: string;
  sort?: 'newest' | 'oldest' | 'sla';
  page?: number;
  perPage?: number;
}

export interface InspectorateSummaryCounts {
  totalReports: number;
  secretReports: number;
  disputedReports: number;
  slaOverdueReports: number;
  milestoneOverdueReports: number;
  avgComplianceScore: number | null;
}

export interface AdminReportsFilter {
  q?: string;
  statusGroup?: BackendStatusGroup;
  categoryId?: string;
  opdUnitId?: string;
  districtId?: string;
  overdueOnly?: boolean;
  sort?: 'newest' | 'oldest' | 'sla';
  page?: number;
  perPage?: number;
}

export interface AdminUsersFilter {
  q?: string;
  role?: Exclude<UserRole, 'GUEST'>;
  opdUnitId?: string;
  isActive?: boolean;
  page?: number;
  perPage?: number;
}

export interface AdminAuditLogsFilter {
  q?: string;
  actorRole?: UserRole | 'SYSTEM';
  actionType?: AuditActionType;
  page?: number;
  perPage?: number;
}

export interface AdminLocationVillage {
  id: string;
  districtId: string;
  name: string;
  kind: 'DESA' | 'KELURAHAN';
}

export interface AdminLocationDistrict {
  id: string;
  code: string;
  name: string;
  opdUnitId: string | null;
  opdUnitName: string | null;
  lat: number | null;
  lng: number | null;
  villages: AdminLocationVillage[];
}

export interface ScorecardQueryParams {
  month?: number;
  year?: number;
  sort?: 'compliance_desc' | 'compliance_asc' | 'name_asc' | 'overdue_desc' | 'dispute_desc' | 'sla_asc';
}

export interface DashboardOverviewData {
  scope: string;
  totalReports: number;
  kpiGroups: {
    notStarted: number;
    inProgress: number;
    waitingConfirmOrDisputed: number;
    budgetScheduled: number;
    done: number;
    rejected: number;
  };
  countsByStatus: Record<TicketStatus, number>;
  dailyTrend: Array<{
    date: string;
    incoming: number;
    completed: number;
  }>;
  byCategory: Array<{
    categoryId: string;
    code: string;
    name: string;
    shortName: string;
    count: number;
  }>;
  mapPoints: Array<{
    id: string;
    ticketCode: string;
    title: string;
    status: TicketStatus;
    statusLabel: string;
    latitude: number;
    longitude: number;
  }>;
}

export interface Report {
  id: string;
  ticketCode: string;
  reporterId: string;
  reporterName: string;
  isSecret: boolean;
  secretTokenHash?: string | null;
  /** Stored only for demo documentation of seeded Purwodadi case; real submissions show token once. */
  demoPlainToken?: string | null;
  categoryId: string;
  issueType: IssueType;
  slaHours: 24 | 48 | 72;
  duplicateRadiusMeters: number;
  geotagToleranceMeters: number;
  opdUnitId: string;
  assignedOfficerId: string | null;
  resolutionTrack: ResolutionTrack | null;
  status: TicketStatus;
  currentCycle: number;
  title: string;
  descriptionSanitized: string;
  districtId: string;
  villageId: string;
  latitude: number;
  longitude: number;
  addressHint: string;
  upvoteCount: number;
  upvoterIds: string[];
  watcherIds: string[];
  hasUpvoted?: boolean;
  isOwnReport?: boolean;
  permissions?: ReportPermissions;
  beforePhotoUrl?: string | null;
  afterPhotoUrl?: string | null;
  afterThumbnailUrl?: string | null;
  hasBeforeAfterPhotos?: boolean;
  slaStartedAt: string | null;
  slaCycleStartedAt: string | null;
  slaPausedAt: string | null;
  slaDeadlineAt: string | null;
  slaStoppedAt: string | null;
  slaZone?: SlaZone;
  slaRemainingSeconds?: number | null;
  signoffDeadlineAt: string | null;
  isSlaOverdue: boolean;
  isMilestoneOverdue: boolean;
  geotagWarning: boolean;
  isLate: boolean;
  rejectionReasonCode?: string | null;
  rejectionNote?: string | null;
  budgetSchedule?: BudgetSchedule | null;
  officerLastNote?: string | null;
  photos: ReportPhoto[];
  disputes: DisputeRecord[];
  rating?: RatingRecord | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpdScorecardRow {
  unitId: string;
  unitName: string;
  level: UnitLevel;
  validTickets: number;
  budgetScheduledCount: number;
  verifiedPhysicalCount: number;
  closedByAuditCount?: number;
  activeCount?: number;
  disputedCount?: number;
  overdueCount: number;
  reopenedCount: number;
  rejectedCount: number;
  secretCount: number;
  slaComplianceRate: number | null;
  physicalResolutionRate: number | null;
  disputeRate: number | null;
  physicalQualityIndex: number | null;
  complianceScore: number | null;
}

export interface GlobalStats {
  totalValid: number;
  pendingVerification: number;
  inProgress: number;
  budgetScheduled: number;
  pendingSignOff: number;
  disputed: number;
  verifiedPhysical: number;
  closedByAudit: number;
  rejected: number;
  avgComplianceScore?: number | null;
}

export interface NearbyMatch {
  report: Report;
  distanceMeters: number;
}

export interface ApiErrorShape {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

export class PastaraApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'PastaraApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
