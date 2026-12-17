import { isWithinCilacapBounds } from '@/config/regions';
import { createInitialSeed, hashSecretToken, type PastaraStoreData } from '@/data/cilacapSeed';
import { findNearbyDuplicates, haversineDistanceMeters } from '@/lib/haversine';
import { sanitizePublicText } from '@/lib/piiSanitizer';
import { computeGlobalStats, computeOpdScorecards } from '@/lib/scorecard';
import { addWorkingDays } from '@/lib/sla';
import { assertValidTransition } from '@/lib/stateMachine';
import { STATUS_CONFIG } from '@/config/statuses';
import {
  PastaraApiError,
  type AdminAuditLogsFilter,
  type AdminLocationDistrict,
  type AdminReportsFilter,
  type AdminUsersFilter,
  type AppNotification,
  type AuditActionType,
  type AuditLog,
  type BackendStatusGroup,
  type Category,
  type CitizenReportsFilter,
  type DashboardOverviewData,
  type District,
  type GlobalStats,
  type InspectorateReportsFilter,
  type InspectorateSummaryCounts,
  type NearbyMatch,
  type OfficerTasksFilter,
  type OpdScorecardRow,
  type OpdUnit,
  type PaginationMeta,
  type PublicReportsFilter,
  type RatingSubmissionResult,
  type Report,
  type ReportPhoto,
  type ScorecardQueryParams,
  type TicketStatus,
  type UnitReportsFilter,
  type UpvoteResult,
  type User,
  type Village,
  type WatchResult,
} from '@/types/pastara';

const STORAGE_KEY = 'pastara_test_store_v1';
const SESSION_KEY = 'pastara_test_session_v1';

interface StoredSession {
  token: string;
  userId: string;
  expiresAt: string;
}

function loadStore(): PastaraStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PastaraStoreData;
    }
  } catch {
    // Fallback to clean seed if storage unavailable/corrupted
  }
  const initial = createInitialSeed();
  saveStore(initial);
  return initial;
}

function saveStore(store: PastaraStoreData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function resetSimulationData(): void {
  const fresh = createInitialSeed();
  saveStore(fresh);
}

function getServerTimeIso(): string {
  return new Date().toISOString();
}

function generateTicketCode(existing: Report[]): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    let suffix = '';
    for (let i = 0; i < 8; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    code = `PST-${suffix}`;
  } while (existing.some((r) => r.ticketCode === code));
  return code;
}

function generateSecretToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `TKN-${part()}-${part()}`;
}

function addAudit(
  store: PastaraStoreData,
  entry: Omit<AuditLog, 'id' | 'createdAt'>,
): void {
  store.auditLogs.unshift({
    ...entry,
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: getServerTimeIso(),
  });
}

function pushNotification(
  store: PastaraStoreData,
  userIds: string[],
  payload: { reportId: string | null; ticketCode?: string | null; title: string; message: string },
): void {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  const now = getServerTimeIso();
  for (const userId of unique) {
    store.notifications.unshift({
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      reportId: payload.reportId,
      ticketCode: payload.ticketCode,
      title: payload.title,
      message: payload.message,
      isRead: false,
      createdAt: now,
    });
  }
}

function getCurrentUserFromStore(store: PastaraStoreData): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as StoredSession;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    const user = store.users.find((u) => u.id === session.userId && u.isActive);
    return user ?? null;
  } catch {
    return null;
  }
}

function requireAuth(store: PastaraStoreData): User {
  const user = getCurrentUserFromStore(store);
  if (!user) {
    throw new PastaraApiError(401, 'UNAUTHENTICATED', 'Sesi Anda telah berakhir. Silakan masuk kembali.');
  }
  return user;
}

function matchesStatusGroup(status: TicketStatus, group?: BackendStatusGroup): boolean {
  if (!group) return true;
  switch (group) {
    case 'ACTIVE':
      return (
        status !== 'VERIFIED_CLOSED' &&
        status !== 'AUTO_VERIFIED_CLOSED' &&
        status !== 'CLOSED_BY_AUDIT' &&
        status !== 'REJECTED'
      );
    case 'NOT_STARTED':
      return status === 'SUBMITTED' || status === 'ROUTED_TO_UNIT';
    case 'IN_PROGRESS':
      return status === 'IN_PROGRESS' || status === 'REOPENED_BY_AUDIT';
    case 'WAITING_CONFIRM':
      return status === 'PENDING_CITIZEN_SIGN_OFF';
    case 'BUDGET':
      return status === 'BUDGET_SCHEDULED';
    case 'DISPUTED':
      return status === 'DISPUTED';
    case 'DONE':
      return (
        status === 'VERIFIED_CLOSED' ||
        status === 'AUTO_VERIFIED_CLOSED' ||
        status === 'CLOSED_BY_AUDIT'
      );
    case 'REJECTED':
      return status === 'REJECTED';
  }
}

function matchesJakartaPeriod(iso: string, month?: number, year?: number): boolean {
  if (!month && !year) return true;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date(iso));
  const y = Number(parts.find((p) => p.type === 'year')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'month')?.value ?? 0);
  if (year && y !== year) return false;
  if (month && m !== month) return false;
  return true;
}

/**
 * Sanitize report payload based on caller role (SR-010, BR-026, BR-039).
 */
function serializeReportForUser(report: Report, viewer: User | null): Report {
  const copy = structuredClone(report);
  if (copy.isSecret) {
    const canSeeReporter =
      viewer !== null && (viewer.id === copy.reporterId || viewer.role === 'INSPEKTORAT');
    if (!canSeeReporter) {
      copy.reporterName = 'Pelapor Rahasia';
    }
  }
  return copy;
}

export const mockPastaraService = {
  getServerTime(): string {
    return getServerTimeIso();
  },

  // Auth (M01)
  async getSessionUser(): Promise<User | null> {
    const store = loadStore();
    return getCurrentUserFromStore(store);
  },

  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const store = loadStore();
    const trimmed = email.trim();
    const user = store.users.find((u) => u.email === trimmed);
    if (!user || !user.isActive || store.passwords[user.email] !== password) {
      throw new PastaraApiError(401, 'INVALID_CREDENTIALS', 'Email atau password salah.');
    }
    const token = `pst_tok_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    const session: StoredSession = {
      token,
      userId: user.id,
      expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { user, token };
  },

  async registerWarga(input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    passwordConfirmation?: string;
  }): Promise<{ user: User; token: string }> {
    const store = loadStore();
    const normalized = input.email.trim().toLowerCase();
    if (store.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Email sudah terdaftar.', {
        email: 'Email sudah terdaftar.',
      });
    }
    const user: User = {
      id: `usr-warga-${Date.now()}`,
      name: input.name.trim(),
      email: normalized,
      phone: input.phone?.trim() || undefined,
      role: 'WARGA', // Strictly enforced WARGA (BR-040, SR-009)
      opdUnitId: null,
      isActive: true,
      createdAt: getServerTimeIso(),
    };
    store.users.push(user);
    store.passwords[normalized] = input.password;
    saveStore(store);
    return this.login(normalized, input.password);
  },

  async logout(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
  },

  async updateProfile(input: { name: string; phone?: string }): Promise<User> {
    const store = loadStore();
    const me = requireAuth(store);
    me.name = input.name.trim();
    me.phone = input.phone?.trim() || undefined;
    saveStore(store);
    return { ...me };
  },

  async uploadProfileAvatar(file: File): Promise<User> {
    const store = loadStore();
    const me = requireAuth(store);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Format foto profil harus JPG, PNG, atau WebP.',
        { avatar: 'Format foto profil harus JPG, PNG, atau WebP.' },
      );
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Ukuran foto profil maksimal 2 MB.', {
        avatar: 'Ukuran foto profil maksimal 2 MB.',
      });
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new PastaraApiError(422, 'VALIDATION_ERROR', 'Gagal membaca file gambar.'));
      reader.onerror = () =>
        reject(new PastaraApiError(422, 'VALIDATION_ERROR', 'Gagal membaca file gambar.'));
      reader.readAsDataURL(file);
    });
    me.avatarUrl = dataUrl;
    saveStore(store);
    return { ...me };
  },

  async deleteProfileAvatar(): Promise<User> {
    const store = loadStore();
    const me = requireAuth(store);
    me.avatarUrl = null;
    saveStore(store);
    return { ...me };
  },

  async changePassword(input: {
    oldPassword: string;
    newPassword: string;
    confirmPassword?: string;
  }): Promise<void> {
    const store = loadStore();
    const me = requireAuth(store);
    if (store.passwords[me.email] !== input.oldPassword) {
      throw new PastaraApiError(422, 'INVALID_PASSWORD', 'Password lama tidak sesuai.', {
        oldPassword: 'Password lama tidak sesuai.',
      });
    }
    store.passwords[me.email] = input.newPassword;
    saveStore(store);
  },

  // Master data
  async getMasterData(): Promise<{
    units: OpdUnit[];
    categories: Category[];
    districts: District[];
    villages: Village[];
    serverTime: string;
  }> {
    const store = loadStore();
    return {
      units: store.units,
      categories: store.categories,
      districts: store.districts,
      villages: store.villages,
      serverTime: getServerTimeIso(),
    };
  },

  // Public portal (M02)
  async getPublicPortalData(): Promise<{
    reports: Report[];
    stats: GlobalStats;
    scorecards: OpdScorecardRow[];
    serverTime: string;
  }> {
    const store = loadStore();
    const viewer = getCurrentUserFromStore(store);
    // Secret reports are strictly hidden from public map/list (BR-026)
    const publicReports = store.reports
      .filter((r) => !r.isSecret)
      .map((r) => serializeReportForUser(r, viewer))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      reports: publicReports,
      stats: computeGlobalStats(store.reports),
      scorecards: computeOpdScorecards(store.units, store.reports, store.auditLogs),
      serverTime: getServerTimeIso(),
    };
  },

  async browsePublicReports(filter: PublicReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const viewer = getCurrentUserFromStore(store);
    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(1, Math.min(50, filter.perPage ?? 20));

    const filtered = store.reports
      .filter((r) => {
        if (r.isSecret) return false;
        if (filter.categoryId && r.categoryId !== filter.categoryId) return false;
        if (filter.status && r.status !== filter.status) return false;
        if (!filter.status && filter.statusGroup && !matchesStatusGroup(r.status, filter.statusGroup)) {
          return false;
        }
        if (filter.opdUnitId && r.opdUnitId !== filter.opdUnitId) return false;
        if (filter.districtId && r.districtId !== filter.districtId) return false;
        if (filter.overdueOnly && !r.isSlaOverdue && !r.isMilestoneOverdue) return false;
        if (filter.hasAfterPhoto && !r.photos.some((p) => p.type === 'AFTER')) return false;
        if (q) {
          return (
            r.title.toLowerCase().includes(q) ||
            r.ticketCode.toLowerCase().includes(q) ||
            r.addressHint.toLowerCase().includes(q) ||
            r.descriptionSanitized.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => {
        const serialized = serializeReportForUser(r, viewer);
        serialized.hasUpvoted = viewer ? r.upvoterIds.includes(viewer.id) : false;
        serialized.isOwnReport = viewer ? r.reporterId === viewer.id : false;
        return serialized;
      })
      .sort((a, b) => {
        if (filter.sortBy === 'upvotes') return b.upvoteCount - a.upvoteCount;
        if (filter.sortBy === 'sla') {
          const aTime = a.slaDeadlineAt ? new Date(a.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bTime = b.slaDeadlineAt ? new Date(b.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    const reports = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

    return {
      reports,
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async getPublicMapMarkers(
    filter: Omit<PublicReportsFilter, 'q' | 'sortBy' | 'page' | 'perPage'> = {},
  ): Promise<{
    reports: Report[];
    serverTime: string;
  }> {
    const store = loadStore();
    const viewer = getCurrentUserFromStore(store);

    const reports = store.reports
      .filter((r) => {
        if (r.isSecret) return false;
        if (filter.categoryId && r.categoryId !== filter.categoryId) return false;
        if (filter.status && r.status !== filter.status) return false;
        if (!filter.status && filter.statusGroup && !matchesStatusGroup(r.status, filter.statusGroup)) {
          return false;
        }
        if (filter.opdUnitId && r.opdUnitId !== filter.opdUnitId) return false;
        if (filter.districtId && r.districtId !== filter.districtId) return false;
        if (filter.overdueOnly && !r.isSlaOverdue && !r.isMilestoneOverdue) return false;
        return true;
      })
      .map((r) => {
        const serialized = serializeReportForUser(r, viewer);
        serialized.hasUpvoted = viewer ? r.upvoterIds.includes(viewer.id) : false;
        serialized.isOwnReport = viewer ? r.reporterId === viewer.id : false;
        return serialized;
      });

    return {
      reports,
      serverTime: getServerTimeIso(),
    };
  },

  async getPublicScorecard(params: ScorecardQueryParams = {}): Promise<{
    stats: GlobalStats;
    scorecards: OpdScorecardRow[];
    period: { month: number | null; year: number | null };
    serverTime: string;
  }> {
    const store = loadStore();
    const scopedReports = store.reports.filter((r) =>
      matchesJakartaPeriod(r.createdAt, params.month, params.year),
    );
    const stats = computeGlobalStats(scopedReports);
    let scorecards = computeOpdScorecards(store.units, scopedReports, store.auditLogs);

    const scored = scorecards.filter((s) => s.complianceScore !== null);
    stats.avgComplianceScore =
      scored.length > 0
        ? Math.round(
            (scored.reduce((acc, s) => acc + (s.complianceScore ?? 0), 0) / scored.length) * 100,
          ) / 100
        : null;

    if (params.sort === 'compliance_asc') {
      scorecards = [...scorecards].sort((a, b) => (a.complianceScore ?? 999) - (b.complianceScore ?? 999));
    } else if (params.sort === 'name_asc') {
      scorecards = [...scorecards].sort((a, b) => a.unitName.localeCompare(b.unitName, 'id'));
    } else if (params.sort === 'overdue_desc') {
      scorecards = [...scorecards].sort((a, b) => b.overdueCount - a.overdueCount);
    } else if (params.sort === 'dispute_desc') {
      scorecards = [...scorecards].sort((a, b) => (b.disputeRate ?? -1) - (a.disputeRate ?? -1));
    }

    return {
      stats,
      scorecards,
      period: {
        month: params.month ?? null,
        year: params.year ?? null,
      },
      serverTime: getServerTimeIso(),
    };
  },

  async getReportDetail(
    idOrCode: string,
    secretToken?: string,
  ): Promise<{ report: Report; auditLogs: AuditLog[]; serverTime: string; canSignOffByToken: boolean }> {
    const store = loadStore();
    const viewer = getCurrentUserFromStore(store);
    const report = store.reports.find(
      (r) => r.id === idOrCode || r.ticketCode.toUpperCase() === idOrCode.trim().toUpperCase(),
    );

    if (!report) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan atau token tidak valid.');
    }

    let canSignOffByToken = false;
    if (report.isSecret) {
      const validToken = Boolean(
        secretToken && report.secretTokenHash && hashSecretToken(secretToken) === report.secretTokenHash,
      );
      const isReporter = viewer?.id === report.reporterId;
      const isInspektorat = viewer?.role === 'INSPEKTORAT';
      const isUnitAdmin = viewer?.role === 'ADMIN_UNIT' && viewer.opdUnitId === report.opdUnitId;
      const isAssignedOfficer = viewer?.role === 'PETUGAS' && report.assignedOfficerId === viewer.id;

      if (!validToken && !isReporter && !isInspektorat && !isUnitAdmin && !isAssignedOfficer) {
        throw new PastaraApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan atau token tidak valid.');
      }
      if (validToken) canSignOffByToken = true;
    }

    const logs = store.auditLogs
      .filter((l) => l.reportId === report.id && (!l.isInternal || viewer?.role === 'INSPEKTORAT'))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      report: serializeReportForUser(report, viewer),
      auditLogs: logs,
      serverTime: getServerTimeIso(),
      canSignOffByToken,
    };
  },

  async trackTicket(
    ticketCode: string,
    secretToken?: string,
  ): Promise<
    | { requiresToken: true; ticketCode: string }
    | { requiresToken: false; report: Report; auditLogs: AuditLog[]; serverTime: string; canSignOffByToken: boolean }
  > {
    const store = loadStore();
    const cleanCode = ticketCode.trim().toUpperCase();
    const report = store.reports.find((r) => r.ticketCode.toUpperCase() === cleanCode);
    if (!report) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan atau token tidak valid.');
    }
    if (report.isSecret && !secretToken) {
      return { requiresToken: true, ticketCode: report.ticketCode };
    }
    if (report.isSecret && secretToken) {
      if (!report.secretTokenHash || hashSecretToken(secretToken) !== report.secretTokenHash) {
        throw new PastaraApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan atau token tidak valid.');
      }
    }
    const detail = await this.getReportDetail(report.ticketCode, secretToken);
    return { requiresToken: false, ...detail };
  },

  // Citizen reporting and sign-off (M03, M06)
  async checkNearbyDuplicates(params: {
    categoryId: string;
    latitude: number;
    longitude: number;
  }): Promise<NearbyMatch[]> {
    const store = loadStore();
    const cat = store.categories.find((c) => c.id === params.categoryId);
    if (!cat) return [];
    return findNearbyDuplicates(store.reports, {
      ...params,
      radiusMeters: cat.duplicateRadiusMeters,
    });
  },

  async createReport(input: {
    categoryId: string;
    districtId: string;
    villageId: string;
    latitude: number;
    longitude: number;
    addressHint: string;
    title?: string;
    description: string;
    isSecret: boolean;
    photoDataUrls: string[];
    photoFiles?: File[];
  }): Promise<{ report: Report; secretToken?: string }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'WARGA') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya akun Warga yang dapat membuat laporan.');
    }
    if (!isWithinCilacapBounds(input.latitude, input.longitude)) {
      throw new PastaraApiError(422, 'OUT_OF_BOUNDS', 'Lokasi berada di luar wilayah Kabupaten Cilacap.');
    }
    const cat = store.categories.find((c) => c.id === input.categoryId);
    const district = store.districts.find((d) => d.id === input.districtId);
    const village = store.villages.find(
      (v) => v.id === input.villageId && v.districtId === input.districtId,
    );
    if (!cat || !village) {
      throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Kategori atau wilayah tidak valid.');
    }
    if (input.photoDataUrls.length < 1 || input.photoDataUrls.length > 3) {
      throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Wajib melampirkan 1 sampai 3 foto kondisi awal.');
    }

    // Auto-Routing (FR-012, BR-003, D-04): CAT-05 routes to the district's Kecamatan unit
    const routedUnitId =
      cat.routeByDistrict || cat.code === 'CAT-05'
        ? (district?.opdUnitId ?? '')
        : cat.defaultUnitId;
    const unit = store.units.find((u) => u.id === routedUnitId && u.isActive);
    if (!unit) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Unit kerja kecamatan untuk wilayah ini belum diatur atau sedang nonaktif.',
      );
    }
    const now = getServerTimeIso();
    const id = `rep-${Date.now()}`;
    const ticketCode = generateTicketCode(store.reports);
    const plainSecretToken = input.isSecret ? generateSecretToken() : undefined;
    const placeLabel =
      input.addressHint.trim() ||
      `${village.name}${district ? `, Kec. ${district.name}` : ''}`;
    const rawTitle = input.title?.trim() || `${cat.shortName} di ${placeLabel}`;

    const report: Report = {
      id,
      ticketCode,
      reporterId: me.id,
      reporterName: me.name,
      isSecret: input.isSecret,
      secretTokenHash: plainSecretToken ? hashSecretToken(plainSecretToken) : null,
      categoryId: cat.id,
      issueType: cat.issueType,
      slaHours: cat.slaHours,
      duplicateRadiusMeters: cat.duplicateRadiusMeters,
      geotagToleranceMeters: cat.geotagToleranceMeters,
      opdUnitId: routedUnitId,
      assignedOfficerId: null,
      resolutionTrack: null,
      status: 'ROUTED_TO_UNIT',
      currentCycle: 1,
      title: sanitizePublicText(rawTitle.slice(0, 120)),
      descriptionSanitized: sanitizePublicText(input.description.trim()),
      districtId: input.districtId,
      villageId: input.villageId,
      latitude: input.latitude,
      longitude: input.longitude,
      addressHint: input.addressHint.trim() || village.name,
      upvoteCount: 0,
      upvoterIds: [],
      watcherIds: [],
      slaStartedAt: null,
      slaCycleStartedAt: null,
      slaPausedAt: null,
      slaDeadlineAt: null,
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      photos: input.photoDataUrls.map((url, idx) => ({
        id: `ph-${id}-b${idx + 1}`,
        reportId: id,
        type: 'BEFORE',
        cycle: 1,
        sequence: idx + 1,
        url,
        capturedLat: input.latitude,
        capturedLng: input.longitude,
        uploadedAt: now,
      })),
      disputes: [],
      rating: null,
      createdAt: now,
      updatedAt: now,
    };

    store.reports.unshift(report);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'WARGA',
      actorLabel: report.isSecret ? 'Pelapor Rahasia' : 'Warga Pelapor',
      actionType: 'SUBMITTED',
      fromStatus: null,
      toStatus: 'SUBMITTED',
      note: 'Laporan geospasial diterima sistem.',
    });
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: null,
      actorRole: 'SYSTEM',
      actorLabel: 'Sistem Auto-Routing',
      actionType: 'ROUTED',
      fromStatus: 'SUBMITTED',
      toStatus: 'ROUTED_TO_UNIT',
      note: `Dirutekan otomatis ke ${unit?.name ?? 'Unit Kerja'} (SLA ${cat.slaHours} jam).`,
    });

    const unitAdmins = store.users
      .filter((u) => u.role === 'ADMIN_UNIT' && u.opdUnitId === routedUnitId && u.isActive)
      .map((u) => u.id);
    pushNotification(store, unitAdmins, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Laporan baru masuk',
      message: `${report.title} menunggu verifikasi unit Anda.`,
    });

    saveStore(store);
    return { report, secretToken: plainSecretToken };
  },

  async upvoteReport(reportId: string): Promise<UpvoteResult> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'WARGA') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Warga yang dapat mendukung laporan.');
    }
    const report = store.reports.find((r) => r.id === reportId);
    if (!report) throw new PastaraApiError(404, 'NOT_FOUND', 'Laporan tidak ditemukan.');
    if (report.isSecret || report.reporterId === me.id) {
      throw new PastaraApiError(403, 'FORBIDDEN', 'Tidak dapat mendukung laporan sendiri atau laporan rahasia.');
    }
    if (report.upvoterIds.includes(me.id)) {
      throw new PastaraApiError(409, 'ALREADY_UPVOTED', 'Anda sudah mendukung laporan ini.');
    }
    report.upvoterIds.push(me.id);
    if (!report.watcherIds.includes(me.id)) report.watcherIds.push(me.id);
    report.upvoteCount += 1;
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'WARGA',
      actorLabel: 'Warga Pendukung',
      actionType: 'UPVOTED',
      note: 'Warga memberikan +1 dukungan dan otomatis memantau progres.',
    });
    saveStore(store);
    return {
      reportId: report.id,
      ticketCode: report.ticketCode,
      upvoteCount: report.upvoteCount,
      isWatching: true,
    };
  },

  async toggleWatchReport(reportId: string, isWatching?: boolean): Promise<WatchResult> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === reportId);
    if (!report) throw new PastaraApiError(404, 'NOT_FOUND', 'Laporan tidak ditemukan.');
    const currentlyWatching = report.watcherIds.includes(me.id);
    const nextWatching = isWatching !== undefined ? isWatching : !currentlyWatching;
    if (!nextWatching) {
      report.watcherIds = report.watcherIds.filter((id) => id !== me.id);
    } else if (!currentlyWatching) {
      report.watcherIds.push(me.id);
    }
    saveStore(store);
    return {
      reportId: report.id,
      ticketCode: report.ticketCode,
      isWatching: nextWatching,
    };
  },

  async getDashboardOverview(days = 10): Promise<DashboardOverviewData> {
    const store = loadStore();
    const me = requireAuth(store);

    let scoped: Report[] = [];
    let scope = 'SYSTEM';
    if (me.role === 'WARGA') {
      scope = 'CITIZEN';
      scoped = store.reports.filter(
        (r) => r.reporterId === me.id || (!r.isSecret && r.watcherIds.includes(me.id)),
      );
    } else if (me.role === 'ADMIN_UNIT') {
      scope = 'UNIT';
      scoped = store.reports.filter((r) => r.opdUnitId === me.opdUnitId);
    } else if (me.role === 'PETUGAS') {
      scope = 'OFFICER';
      scoped = store.reports.filter((r) => r.assignedOfficerId === me.id);
    } else if (me.role === 'INSPEKTORAT') {
      scope = 'INSPECTORATE';
      scoped = store.reports;
    } else {
      scope = 'SUPER_ADMIN';
      scoped = store.reports;
    }

    const countsByStatus: Record<TicketStatus, number> = {
      SUBMITTED: 0,
      ROUTED_TO_UNIT: 0,
      REJECTED: 0,
      BUDGET_SCHEDULED: 0,
      IN_PROGRESS: 0,
      PENDING_CITIZEN_SIGN_OFF: 0,
      DISPUTED: 0,
      REOPENED_BY_AUDIT: 0,
      VERIFIED_CLOSED: 0,
      AUTO_VERIFIED_CLOSED: 0,
      CLOSED_BY_AUDIT: 0,
    };

    const byDay = new Map<string, { incoming: number; completed: number }>();
    const catCounts = new Map<string, number>();

    for (const r of scoped) {
      countsByStatus[r.status] += 1;
      catCounts.set(r.categoryId, (catCounts.get(r.categoryId) ?? 0) + 1);
      const dayKey = r.createdAt.slice(0, 10);
      const bucket = byDay.get(dayKey) ?? { incoming: 0, completed: 0 };
      bucket.incoming += 1;
      if (matchesStatusGroup(r.status, 'DONE')) bucket.completed += 1;
      byDay.set(dayKey, bucket);
    }

    const dailyTrend = Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-Math.max(7, Math.min(30, days)))
      .map(([date, vals]) => ({ date, ...vals }));

    const byCategory = store.categories
      .map((c) => ({
        categoryId: c.id,
        code: c.code,
        name: c.name,
        shortName: c.shortName,
        count: catCounts.get(c.id) ?? 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      scope,
      totalReports: scoped.length,
      kpiGroups: {
        notStarted: countsByStatus.SUBMITTED + countsByStatus.ROUTED_TO_UNIT,
        inProgress: countsByStatus.IN_PROGRESS + countsByStatus.REOPENED_BY_AUDIT,
        waitingConfirmOrDisputed: countsByStatus.PENDING_CITIZEN_SIGN_OFF + countsByStatus.DISPUTED,
        budgetScheduled: countsByStatus.BUDGET_SCHEDULED,
        done:
          countsByStatus.VERIFIED_CLOSED +
          countsByStatus.AUTO_VERIFIED_CLOSED +
          countsByStatus.CLOSED_BY_AUDIT,
        rejected: countsByStatus.REJECTED,
      },
      countsByStatus,
      dailyTrend,
      byCategory,
      mapPoints: scoped.slice(0, 500).map((r) => ({
        id: r.id,
        ticketCode: r.ticketCode,
        title: r.title,
        status: r.status,
        statusLabel: STATUS_CONFIG[r.status].label,
        latitude: r.latitude,
        longitude: r.longitude,
      })),
    };
  },

  async listCitizenReports(filter: CitizenReportsFilter): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));

    const base =
      filter.tab === 'watching'
        ? store.reports.filter(
            (r) => !r.isSecret && r.watcherIds.includes(me.id) && r.reporterId !== me.id,
          )
        : store.reports.filter((r) => r.reporterId === me.id);

    const filtered = base
      .filter((r) => {
        if (filter.statusGroup && !matchesStatusGroup(r.status, filter.statusGroup)) return false;
        if (q) {
          return (
            r.ticketCode.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.addressHint.toLowerCase().includes(q) ||
            r.descriptionSanitized.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => {
        const serialized = serializeReportForUser(r, me);
        serialized.isOwnReport = r.reporterId === me.id;
        serialized.hasUpvoted = r.upvoterIds.includes(me.id);
        return serialized;
      })
      .sort((a, b) =>
        filter.sort === 'oldest'
          ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    const reports = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

    return {
      reports,
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async getWargaDashboard(): Promise<{ own: Report[]; watched: Report[]; serverTime: string }> {
    const store = loadStore();
    const me = requireAuth(store);
    const own = store.reports
      .filter((r) => r.reporterId === me.id)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    const watched = store.reports
      .filter((r) => !r.isSecret && r.watcherIds.includes(me.id) && r.reporterId !== me.id)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return { own, watched, serverTime: getServerTimeIso() };
  },

  async submitCitizenSignOff(input: {
    reportId: string;
    ticketCode?: string;
    decision: 'APPROVE' | 'REJECT';
    reason?: string;
    counterPhotos?: string[];
    counterPhotoFiles?: File[];
    secretToken?: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = getCurrentUserFromStore(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report) throw new PastaraApiError(404, 'NOT_FOUND', 'Laporan tidak ditemukan.');

    const byToken = Boolean(
      report.isSecret &&
        input.secretToken &&
        report.secretTokenHash &&
        hashSecretToken(input.secretToken) === report.secretTokenHash,
    );
    const byReporter = Boolean(me && me.role === 'WARGA' && me.id === report.reporterId);
    if (!byToken && !byReporter) {
      throw new PastaraApiError(403, 'FORBIDDEN', 'Hanya pelapor pemilik tiket yang berhak memberi keputusan.');
    }

    if (report.signoffDeadlineAt && new Date(report.signoffDeadlineAt).getTime() <= Date.now()) {
      throw new PastaraApiError(409, 'SIGNOFF_EXPIRED', 'Batas waktu konfirmasi telah berakhir.');
    }

    const targetStatus: TicketStatus =
      input.decision === 'APPROVE' ? 'VERIFIED_CLOSED' : 'DISPUTED';
    assertValidTransition(report.status, targetStatus, byToken ? 'SECRET_TOKEN' : 'WARGA');

    const now = getServerTimeIso();
    const prev = report.status;

    if (input.decision === 'APPROVE') {
      report.status = 'VERIFIED_CLOSED';
      report.slaStoppedAt = now;
      report.updatedAt = now;
      addAudit(store, {
        reportId: report.id,
        ticketCode: report.ticketCode,
        actorId: me?.id ?? report.reporterId,
        actorRole: 'WARGA',
        actorLabel: report.isSecret ? 'Pelapor Rahasia' : 'Warga Pelapor',
        actionType: 'CITIZEN_APPROVED',
        fromStatus: prev,
        toStatus: 'VERIFIED_CLOSED',
        note: 'Pelapor mengonfirmasi perbaikan fisik telah tuntas.',
      });

      const unitAdmins = store.users
        .filter((u) => u.role === 'ADMIN_UNIT' && u.opdUnitId === report.opdUnitId)
        .map((u) => u.id);
      pushNotification(
        store,
        [...unitAdmins, ...(report.assignedOfficerId ? [report.assignedOfficerId] : []), ...report.watcherIds],
        {
          reportId: report.id,
          ticketCode: report.ticketCode,
          title: 'Tiket disahkan tuntas oleh warga',
          message: `${report.title} telah dikonfirmasi selesai oleh pelapor.`,
        },
      );
    } else {
      const reason = input.reason?.trim() ?? '';
      const photos = input.counterPhotos ?? [];
      if (reason.length < 20) {
        throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Alasan penolakan minimal 20 karakter.');
      }
      if (photos.length < 1 || photos.length > 3) {
        throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Wajib mengunggah 1 sampai 3 foto kondisi terbaru.');
      }
      report.status = 'DISPUTED';
      report.updatedAt = now;
      photos.forEach((url, idx) => {
        report.photos.push({
          id: `ph-${report.id}-d-${Date.now()}-${idx}`,
          reportId: report.id,
          type: 'DISPUTE',
          cycle: report.currentCycle,
          sequence: idx + 1,
          url,
          uploadedAt: now,
        });
      });
      report.disputes.push({
        id: `dsp-${Date.now()}`,
        reportId: report.id,
        cycle: report.currentCycle,
        citizenReason: reason,
        raisedAt: now,
        decision: 'PENDING',
      });
      addAudit(store, {
        reportId: report.id,
        ticketCode: report.ticketCode,
        actorId: me?.id ?? report.reporterId,
        actorRole: 'WARGA',
        actorLabel: report.isSecret ? 'Pelapor Rahasia' : 'Warga Pelapor',
        actionType: 'CITIZEN_REJECTED',
        fromStatus: prev,
        toStatus: 'DISPUTED',
        note: `Pelapor menolak klaim selesai: ${reason}`,
      });

      const auditors = store.users.filter((u) => u.role === 'INSPEKTORAT' && u.isActive).map((u) => u.id);
      const unitAdmins = store.users
        .filter((u) => u.role === 'ADMIN_UNIT' && u.opdUnitId === report.opdUnitId)
        .map((u) => u.id);
      pushNotification(
        store,
        [...auditors, ...unitAdmins, ...(report.assignedOfficerId ? [report.assignedOfficerId] : [])],
        {
          reportId: report.id,
          ticketCode: report.ticketCode,
          title: 'Sengketa baru (Veto Warga)',
          message: `${report.title} ditolak pelapor dan memerlukan tinjauan Inspektorat.`,
        },
      );
    }

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async submitMicroRating(input: {
    reportId: string;
    ticketCode?: string;
    speedScore: number;
    physicalQualityScore: number;
    comment?: string;
    secretToken?: string;
  }): Promise<RatingSubmissionResult> {
    const store = loadStore();
    const me = getCurrentUserFromStore(store);
    const report = store.reports.find(
      (r) =>
        r.id === input.reportId ||
        (input.ticketCode && r.ticketCode.toUpperCase() === input.ticketCode.trim().toUpperCase()),
    );
    if (!report) throw new PastaraApiError(404, 'NOT_FOUND', 'Laporan tidak ditemukan.');
    const byToken = Boolean(
      report.isSecret &&
        input.secretToken &&
        report.secretTokenHash &&
        hashSecretToken(input.secretToken) === report.secretTokenHash,
    );
    const byReporter = Boolean(me && me.id === report.reporterId);
    if (!byToken && !byReporter) {
      throw new PastaraApiError(403, 'FORBIDDEN', 'Hanya pelapor yang dapat memberi penilaian.');
    }
    if (report.status !== 'VERIFIED_CLOSED') {
      throw new PastaraApiError(409, 'INVALID_STATE', 'Penilaian hanya dapat diberikan pada tiket tuntas.');
    }
    if (report.rating) {
      throw new PastaraApiError(409, 'ALREADY_RATED', 'Penilaian untuk tiket ini sudah tercatat.');
    }
    const createdAt = getServerTimeIso();
    report.rating = {
      reportId: report.id,
      speedScore: input.speedScore,
      physicalQualityScore: input.physicalQualityScore,
      comment: input.comment?.trim() || undefined,
      createdAt,
    };
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me?.id ?? report.reporterId,
      actorRole: 'WARGA',
      actorLabel: report.isSecret ? 'Pelapor Rahasia' : 'Warga Pelapor',
      actionType: 'RATED',
      note: `Memberikan penilaian: Kecepatan ${input.speedScore}/5, Mutu Fisik ${input.physicalQualityScore}/5.`,
    });
    saveStore(store);
    return {
      reportId: report.id,
      ticketCode: report.ticketCode,
      speedScore: input.speedScore,
      physicalQualityScore: input.physicalQualityScore,
      comment: input.comment?.trim() || undefined,
      createdAt,
    };
  },

  // Admin unit workspace (M04)
  async getAdminUnitWorkspace(): Promise<{
    unit: OpdUnit;
    reports: Report[];
    officers: User[];
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'ADMIN_UNIT' || !me.opdUnitId) {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Admin Unit yang dapat mengakses halaman ini.');
    }
    const unit = store.units.find((u) => u.id === me.opdUnitId);
    if (!unit) throw new PastaraApiError(404, 'UNIT_NOT_FOUND', 'Unit kerja tidak ditemukan.');

    const reports = store.reports
      .filter((r) => r.opdUnitId === me.opdUnitId)
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const officers = store.users
      .filter((u) => u.role === 'PETUGAS' && u.opdUnitId === me.opdUnitId && u.isActive)
      .map((u) => ({
        ...u,
        activeTasksCount: reports.filter(
          (r) =>
            r.assignedOfficerId === u.id &&
            (r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT'),
        ).length,
      }));

    return { unit, reports, officers, serverTime: getServerTimeIso() };
  },

  async listUnitReports(filter: UnitReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'ADMIN_UNIT' || !me.opdUnitId) {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Admin Unit yang dapat mengakses halaman ini.');
    }

    const tabStatuses: Record<NonNullable<UnitReportsFilter['tab']>, TicketStatus[]> = {
      verification: ['ROUTED_TO_UNIT'],
      in_progress: ['IN_PROGRESS', 'REOPENED_BY_AUDIT'],
      apbd: ['BUDGET_SCHEDULED'],
      sign_off: ['PENDING_CITIZEN_SIGN_OFF'],
      disputed: ['DISPUTED'],
      closed: ['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'],
      rejected: ['REJECTED'],
    };

    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));

    const filtered = store.reports
      .filter((r) => {
        if (r.opdUnitId !== me.opdUnitId) return false;
        if (filter.tab && !tabStatuses[filter.tab].includes(r.status)) return false;
        if (filter.categoryId && r.categoryId !== filter.categoryId) return false;
        if (filter.overdueOnly && !r.isSlaOverdue && !r.isMilestoneOverdue) return false;
        if (q) {
          return (
            r.ticketCode.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.addressHint.toLowerCase().includes(q) ||
            r.descriptionSanitized.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => {
        if (filter.sort === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (filter.sort === 'sla') {
          const aTime = a.slaDeadlineAt ? new Date(a.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bTime = b.slaDeadlineAt ? new Date(b.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    const reports = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

    return {
      reports,
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async adminAssignTrack1(input: {
    reportId: string;
    officerId: string;
    note?: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    assertValidTransition(report.status, 'IN_PROGRESS', me.role);

    const officer = store.users.find(
      (u) => u.id === input.officerId && u.role === 'PETUGAS' && u.opdUnitId === me.opdUnitId && u.isActive,
    );
    if (!officer) {
      throw new PastaraApiError(422, 'INVALID_OFFICER', 'Petugas harus aktif dan berasal dari unit yang sama.');
    }

    const now = new Date();
    const deadline = new Date(now.getTime() + report.slaHours * 3_600_000);
    const prev = report.status;
    report.status = 'IN_PROGRESS';
    report.resolutionTrack = 'OPERATIONAL';
    report.assignedOfficerId = officer.id;
    report.slaStartedAt = now.toISOString();
    report.slaCycleStartedAt = now.toISOString();
    report.slaDeadlineAt = deadline.toISOString();
    report.updatedAt = now.toISOString();

    const unit = store.units.find((u) => u.id === me.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
      actionType: 'ASSIGNED',
      fromStatus: prev,
      toStatus: 'IN_PROGRESS',
      note: input.note?.trim()
        ? `Ditugaskan ke ${officer.name}. Catatan: ${input.note.trim()}`
        : `Ditugaskan ke ${officer.name}. Timer SLA ${report.slaHours} jam dimulai.`,
    });

    pushNotification(store, [officer.id, report.reporterId, ...report.watcherIds], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Laporan dalam pengerjaan (Jalur 1)',
      message: `${report.title} ditugaskan ke petugas lapangan dengan tenggat ${report.slaHours} jam.`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async adminScheduleApbd(input: {
    reportId: string;
    fiscalYear: number;
    proposalRefNumber: string;
    targetQuarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
    estimatedBudget?: number | null;
    documentProofName?: string | null;
    documentProofFile?: File | null;
    notes: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    assertValidTransition(report.status, 'BUDGET_SCHEDULED', me.role);

    const now = new Date();
    const docDeadline = addWorkingDays(now, 7);
    const prev = report.status;
    report.status = 'BUDGET_SCHEDULED';
    report.resolutionTrack = 'APBD';
    report.budgetSchedule = {
      fiscalYear: input.fiscalYear,
      proposalRefNumber: input.proposalRefNumber.trim(),
      targetQuarter: input.targetQuarter,
      estimatedBudget: input.estimatedBudget ?? null,
      documentProofName: input.documentProofName ?? null,
      documentDeadlineAt: docDeadline.toISOString(),
      notes: input.notes.trim(),
      scheduledAt: now.toISOString(),
      milestones: [],
    };
    report.updatedAt = now.toISOString();

    const unit = store.units.find((u) => u.id === me.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
      actionType: 'BUDGET_SCHEDULED',
      fromStatus: prev,
      toStatus: 'BUDGET_SCHEDULED',
      note: `Masuk jadwal anggaran ${input.fiscalYear} (${input.targetQuarter}), nomor dokumen ${input.proposalRefNumber}. ${input.notes.trim()}`,
    });

    pushNotification(store, [report.reporterId, ...report.watcherIds], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Laporan masuk jadwal anggaran APBD',
      message: `${report.title} dijadwalkan pada APBD ${input.fiscalYear} (${input.targetQuarter}) dan tetap dipantau publik.`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async adminUpdateMilestone(input: {
    reportId: string;
    quarterLabel?: string;
    note: string;
    documentName?: string | null;
    documentProofFile?: File | null;
    attachmentFile?: File | null;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    if (report.status !== 'BUDGET_SCHEDULED' || !report.budgetSchedule) {
      throw new PastaraApiError(409, 'INVALID_STATE', 'Tiket tidak berstatus Terjadwal APBD.');
    }
    const now = new Date();
    const quarter =
      input.quarterLabel?.trim() || `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
    const unit = store.units.find((u) => u.id === me.opdUnitId);
    const docName =
      input.attachmentFile?.name ?? input.documentProofFile?.name ?? input.documentName ?? null;

    if (docName) {
      report.budgetSchedule.documentProofName = docName;
    }
    report.budgetSchedule.milestones.unshift({
      id: `ms-${Date.now()}`,
      note: input.note.trim(),
      documentName: docName,
      quarterLabel: quarter,
      createdAt: now.toISOString(),
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
    });
    report.isMilestoneOverdue = false;
    report.updatedAt = now.toISOString();

    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
      actionType: 'MILESTONE_UPDATED',
      note: `Pembaruan milestone (${quarter}): ${input.note.trim()}`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async adminStartApbdExecution(input: {
    reportId: string;
    targetDate: string;
    officerId: string;
    note?: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    assertValidTransition(report.status, 'IN_PROGRESS', me.role);

    const officer = store.users.find(
      (u) => u.id === input.officerId && u.role === 'PETUGAS' && u.opdUnitId === me.opdUnitId && u.isActive,
    );
    if (!officer) {
      throw new PastaraApiError(422, 'INVALID_OFFICER', 'Pilih petugas aktif dari unit Anda.');
    }
    // Target date 23:59 WIB = 16:59 UTC (BR-013)
    const deadlineIso = `${input.targetDate}T16:59:00.000Z`;
    if (new Date(deadlineIso).getTime() <= Date.now()) {
      throw new PastaraApiError(422, 'INVALID_DATE', 'Target tanggal selesai harus setelah hari ini.');
    }

    const now = getServerTimeIso();
    const prev = report.status;
    report.status = 'IN_PROGRESS';
    report.assignedOfficerId = officer.id;
    report.slaStartedAt = now;
    report.slaCycleStartedAt = now;
    report.slaDeadlineAt = deadlineIso;
    report.isMilestoneOverdue = false;
    report.updatedAt = now;

    const unit = store.units.find((u) => u.id === me.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
      actionType: 'EXECUTION_STARTED',
      fromStatus: prev,
      toStatus: 'IN_PROGRESS',
      note: `Eksekusi proyek APBD dimulai oleh ${officer.name} dengan target selesai ${input.targetDate} 23:59 WIB.`,
    });

    pushNotification(store, [officer.id, report.reporterId, ...report.watcherIds], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Eksekusi proyek APBD dimulai',
      message: `${report.title} telah memasuki tahap pengerjaan fisik.`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async adminReroute(input: {
    reportId: string;
    targetUnitId: string;
    newCategoryId?: string;
    reason: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    assertValidTransition(report.status, 'ROUTED_TO_UNIT', me.role);

    const targetUnit = store.units.find((u) => u.id === input.targetUnitId && u.isActive);
    if (!targetUnit || targetUnit.id === report.opdUnitId) {
      throw new PastaraApiError(422, 'INVALID_UNIT', 'Unit tujuan harus aktif dan berbeda dari unit saat ini.');
    }

    const fromUnit = store.units.find((u) => u.id === report.opdUnitId);
    report.opdUnitId = targetUnit.id;
    if (input.newCategoryId) {
      const newCat = store.categories.find((c) => c.id === input.newCategoryId);
      if (newCat) {
        report.categoryId = newCat.id;
        report.slaHours = newCat.slaHours;
        report.issueType = newCat.issueType;
        report.duplicateRadiusMeters = newCat.duplicateRadiusMeters;
        report.geotagToleranceMeters = newCat.geotagToleranceMeters;
      }
    }
    report.updatedAt = getServerTimeIso();

    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${fromUnit?.name ?? 'Unit Asal'}`,
      actionType: 'REROUTED',
      fromStatus: 'ROUTED_TO_UNIT',
      toStatus: 'ROUTED_TO_UNIT',
      note: `Dialihkan dari ${fromUnit?.name ?? 'Unit Asal'} ke ${targetUnit.name}. Alasan: ${input.reason.trim()}`,
    });

    const targetAdmins = store.users
      .filter((u) => u.role === 'ADMIN_UNIT' && u.opdUnitId === targetUnit.id && u.isActive)
      .map((u) => u.id);
    pushNotification(store, [...targetAdmins, report.reporterId], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Tiket dialihkan unit kerja',
      message: `${report.title} dialihkan ke ${targetUnit.name}.`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async adminReject(input: {
    reportId: string;
    reasonCode: string;
    explanation: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    assertValidTransition(report.status, 'REJECTED', me.role);

    const now = getServerTimeIso();
    report.status = 'REJECTED';
    report.rejectionReasonCode = input.reasonCode;
    report.rejectionNote = input.explanation.trim();
    report.slaStoppedAt = now;
    report.updatedAt = now;

    const unit = store.units.find((u) => u.id === me.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
      actionType: 'REJECTED',
      fromStatus: 'ROUTED_TO_UNIT',
      toStatus: 'REJECTED',
      note: `Laporan ditolak (${input.reasonCode}): ${input.explanation.trim()}`,
    });

    pushNotification(store, [report.reporterId], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Laporan ditolak setelah verifikasi',
      message: `${report.title}: ${input.explanation.trim()}`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async adminChangeOfficer(input: {
    reportId: string;
    newOfficerId: string;
    reason: string;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.opdUnitId !== me.opdUnitId) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    if (report.status !== 'IN_PROGRESS' && report.status !== 'REOPENED_BY_AUDIT') {
      throw new PastaraApiError(409, 'INVALID_STATE', 'Penggantian petugas hanya saat pengerjaan aktif.');
    }
    const newOfficer = store.users.find(
      (u) => u.id === input.newOfficerId && u.role === 'PETUGAS' && u.opdUnitId === me.opdUnitId && u.isActive,
    );
    if (!newOfficer) {
      throw new PastaraApiError(422, 'INVALID_OFFICER', 'Petugas baru harus aktif dan dari unit yang sama.');
    }
    const oldOfficerId = report.assignedOfficerId;
    report.assignedOfficerId = newOfficer.id;
    report.updatedAt = getServerTimeIso();

    const unit = store.units.find((u) => u.id === me.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'ADMIN_UNIT',
      actorLabel: `Admin Unit · ${unit?.name ?? 'Unit'}`,
      actionType: 'OFFICER_CHANGED',
      note: `Petugas dialihkan ke ${newOfficer.name}. Alasan: ${input.reason.trim()}`,
    });

    pushNotification(store, [newOfficer.id, ...(oldOfficerId ? [oldOfficerId] : [])], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Perubahan penugasan lapangan',
      message: `Penugasan untuk ${report.title} telah diperbarui.`,
    });

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  // Field officer tasks (M05)
  async getPetugasTasks(): Promise<{
    reports: Report[];
    allAssignedReports: Report[];
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'PETUGAS') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Petugas Lapangan yang dapat mengakses halaman ini.');
    }
    const allAssigned = store.reports
      .filter((r) => r.assignedOfficerId === me.id)
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const tasks = allAssigned
      .filter((r) => r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT')
      .sort((a, b) => {
        const aEnd = a.slaDeadlineAt ? new Date(a.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        const bEnd = b.slaDeadlineAt ? new Date(b.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        return aEnd - bEnd;
      });
    return { reports: tasks, allAssignedReports: allAssigned, serverTime: getServerTimeIso() };
  },

  async listOfficerTasks(filter: OfficerTasksFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'PETUGAS') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Petugas Lapangan yang dapat mengakses halaman ini.');
    }

    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));

    const filtered = store.reports
      .filter((r) => {
        if (r.assignedOfficerId !== me.id) return false;
        if (filter.status === 'active') {
          if (r.status !== 'IN_PROGRESS' && r.status !== 'REOPENED_BY_AUDIT') return false;
        } else if (filter.status === 'reopened') {
          if (r.status !== 'REOPENED_BY_AUDIT') return false;
        } else if (filter.status === 'history') {
          if (r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT') return false;
        }
        if (q) {
          return (
            r.ticketCode.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.addressHint.toLowerCase().includes(q) ||
            r.descriptionSanitized.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    const reports = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

    return {
      reports,
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async petugasAddProgress(input: {
    reportId: string;
    note: string;
    photoDataUrls?: string[];
    photoFiles?: File[];
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.assignedOfficerId !== me.id) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    const now = getServerTimeIso();
    (input.photoDataUrls ?? []).forEach((url, idx) => {
      report.photos.push({
        id: `ph-${report.id}-p-${Date.now()}-${idx}`,
        reportId: report.id,
        type: 'PROGRESS',
        cycle: report.currentCycle,
        sequence: idx + 1,
        url,
        uploadedAt: now,
      });
    });
    const unit = store.units.find((u) => u.id === report.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'PETUGAS',
      actorLabel: `Petugas Lapangan · ${unit?.name ?? 'Unit'}`,
      actionType: 'PROGRESS_NOTE',
      note: input.note.trim(),
    });
    pushNotification(store, [report.reporterId, ...report.watcherIds], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Pembaruan progres lapangan',
      message: `${report.title}: ${input.note.trim()}`,
    });
    saveStore(store);
    return serializeReportForUser(report, me);
  },

  async petugasUploadAfterEvidence(input: {
    reportId: string;
    actionNote: string;
    photoDataUrls: string[];
    photoFiles?: File[];
    capturedLat?: number | null;
    capturedLng?: number | null;
  }): Promise<{ report: Report; geotagWarning: boolean; distanceMeters: number | null }> {
    const store = loadStore();
    const me = requireAuth(store);
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report || report.assignedOfficerId !== me.id) {
      throw new PastaraApiError(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    assertValidTransition(report.status, 'PENDING_CITIZEN_SIGN_OFF', me.role);
    if (input.photoDataUrls.length < 1 || input.photoDataUrls.length > 3) {
      throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Wajib mengunggah 1 sampai 3 foto sesudah perbaikan.');
    }

    const distanceMeters =
      input.capturedLat != null && input.capturedLng != null
        ? haversineDistanceMeters(
            report.latitude,
            report.longitude,
            input.capturedLat,
            input.capturedLng,
          )
        : null;

    // Non-blocking geotag warning check (BR-019)
    const geotagWarning =
      distanceMeters === null || distanceMeters > report.geotagToleranceMeters;

    const now = new Date();
    const prev = report.status;
    report.status = 'PENDING_CITIZEN_SIGN_OFF';
    report.slaPausedAt = now.toISOString();
    report.signoffDeadlineAt = new Date(now.getTime() + 72 * 3_600_000).toISOString();
    report.geotagWarning = geotagWarning;
    report.officerLastNote = input.actionNote.trim();
    if (report.slaDeadlineAt && now.getTime() > new Date(report.slaDeadlineAt).getTime()) {
      report.isLate = true;
    }
    report.updatedAt = now.toISOString();

    const newPhotos: ReportPhoto[] = input.photoDataUrls.map((url, idx) => ({
      id: `ph-${report.id}-a-${report.currentCycle}-${Date.now()}-${idx}`,
      reportId: report.id,
      type: 'AFTER',
      cycle: report.currentCycle,
      sequence: idx + 1,
      url,
      capturedLat: input.capturedLat ?? null,
      capturedLng: input.capturedLng ?? null,
      distanceMeters,
      exifTimestamp: now.toISOString(),
      geotagWarning,
      uploadedAt: now.toISOString(),
    }));
    report.photos.push(...newPhotos);

    const unit = store.units.find((u) => u.id === report.opdUnitId);
    addAudit(store, {
      reportId: report.id,
      ticketCode: report.ticketCode,
      actorId: me.id,
      actorRole: 'PETUGAS',
      actorLabel: `Petugas Lapangan · ${unit?.name ?? 'Unit'}`,
      actionType: 'EVIDENCE_SUBMITTED',
      fromStatus: prev,
      toStatus: 'PENDING_CITIZEN_SIGN_OFF',
      note: `${input.actionNote.trim()}${geotagWarning ? ` [Peringatan Geotag: ${distanceMeters !== null ? `${distanceMeters} m` : 'tanpa lokasi'}]` : ''}`,
    });

    pushNotification(store, [report.reporterId, ...report.watcherIds], {
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: 'Bukti perbaikan siap dikonfirmasi',
      message: `Petugas telah mengunggah bukti perbaikan untuk ${report.title}. Mohon konfirmasi dalam 72 jam.`,
    });

    saveStore(store);
    return { report: serializeReportForUser(report, me), geotagWarning, distanceMeters };
  },

  // Inspectorate oversight (M08)
  async getInspektoratDashboard(): Promise<{
    reports: Report[];
    scorecards: OpdScorecardRow[];
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'INSPEKTORAT') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Auditor Inspektorat yang dapat mengakses halaman ini.');
    }
    const reports = store.reports
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return {
      reports,
      scorecards: computeOpdScorecards(store.units, store.reports, store.auditLogs),
      serverTime: getServerTimeIso(),
    };
  },

  async listInspectorateReports(filter: InspectorateReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'INSPEKTORAT') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Auditor Inspektorat yang dapat mengakses halaman ini.');
    }

    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));
    const finalStatuses: TicketStatus[] = ['REJECTED', 'VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'];

    const filtered = store.reports
      .filter((r) => {
        if (filter.tab === 'disputed' && r.status !== 'DISPUTED') return false;
        if (filter.tab === 'sla_overdue' && (finalStatuses.includes(r.status) || !r.isSlaOverdue)) return false;
        if (filter.tab === 'milestone_overdue' && (r.status !== 'BUDGET_SCHEDULED' || !r.isMilestoneOverdue)) {
          return false;
        }
        if (filter.opdUnitId && r.opdUnitId !== filter.opdUnitId) return false;
        if (filter.categoryId && r.categoryId !== filter.categoryId) return false;
        if (q) {
          return (
            r.ticketCode.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.descriptionSanitized.toLowerCase().includes(q) ||
            r.addressHint.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => {
        if (filter.sort === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (filter.sort === 'sla') {
          const aTime = a.slaDeadlineAt ? new Date(a.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bTime = b.slaDeadlineAt ? new Date(b.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    return {
      reports: filtered.slice((currentPage - 1) * perPage, currentPage * perPage),
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async getInspectorateScorecard(params: ScorecardQueryParams = {}): Promise<{
    stats: GlobalStats;
    summary: InspectorateSummaryCounts;
    scorecards: OpdScorecardRow[];
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'INSPEKTORAT') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Auditor Inspektorat yang dapat mengakses halaman ini.');
    }

    const reports = store.reports.filter((r) => {
      if (!params.year && !params.month) return true;
      const d = new Date(r.createdAt);
      if (params.year && d.getFullYear() !== params.year) return false;
      if (params.month && d.getMonth() + 1 !== params.month) return false;
      return true;
    });

    const stats = computeGlobalStats(reports);
    const scorecards = computeOpdScorecards(store.units, reports, store.auditLogs);
    const scored = scorecards.filter((row) => row.complianceScore !== null);
    const avgComplianceScore =
      scored.length > 0
        ? Math.round((scored.reduce((acc, row) => acc + (row.complianceScore ?? 0), 0) / scored.length) * 100) / 100
        : null;

    const finalStatuses: TicketStatus[] = ['REJECTED', 'VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'];
    const summary: InspectorateSummaryCounts = {
      totalReports: reports.length,
      secretReports: reports.filter((r) => r.isSecret).length,
      disputedReports: reports.filter((r) => r.status === 'DISPUTED').length,
      slaOverdueReports: reports.filter((r) => !finalStatuses.includes(r.status) && r.isSlaOverdue).length,
      milestoneOverdueReports: reports.filter(
        (r) => r.status === 'BUDGET_SCHEDULED' && r.isMilestoneOverdue,
      ).length,
      avgComplianceScore,
    };

    const sorted = [...scorecards].sort((a, b) => {
      switch (params.sort) {
        case 'compliance_desc':
          return (b.complianceScore ?? -1) - (a.complianceScore ?? -1);
        case 'overdue_desc':
          return b.overdueCount - a.overdueCount;
        case 'dispute_desc':
          return (b.disputeRate ?? -1) - (a.disputeRate ?? -1);
        case 'sla_asc':
          return (a.slaComplianceRate ?? 999) - (b.slaComplianceRate ?? 999);
        case 'name_asc':
          return a.unitName.localeCompare(b.unitName);
        default:
          return (a.complianceScore ?? 999) - (b.complianceScore ?? 999);
      }
    });

    return {
      stats: { ...stats, avgComplianceScore },
      summary,
      scorecards: sorted,
      serverTime: getServerTimeIso(),
    };
  },

  async inspektoratRuleDispute(input: {
    reportId: string;
    disputeId?: string;
    decision: 'REOPEN' | 'CLOSE_VALID';
    auditNotes: string;
    reopenHours?: 24 | 48 | 72;
  }): Promise<Report> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'INSPEKTORAT') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Auditor Inspektorat yang dapat memutus sengketa.');
    }
    const report = store.reports.find((r) => r.id === input.reportId);
    if (!report) throw new PastaraApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan.');
    if (input.auditNotes.trim().length < 20) {
      throw new PastaraApiError(422, 'VALIDATION_ERROR', 'Catatan putusan audit minimal 20 karakter.');
    }

    const targetStatus: TicketStatus =
      input.decision === 'REOPEN' ? 'REOPENED_BY_AUDIT' : 'CLOSED_BY_AUDIT';
    assertValidTransition(report.status, targetStatus, me.role);

    const now = new Date();
    const pendingDispute = [...report.disputes].reverse().find((d) => d.decision === 'PENDING');

    if (input.decision === 'REOPEN') {
      const hours = input.reopenHours ?? 48;
      report.status = 'REOPENED_BY_AUDIT';
      report.currentCycle += 1;
      report.slaCycleStartedAt = now.toISOString();
      report.slaDeadlineAt = new Date(now.getTime() + hours * 3_600_000).toISOString();
      report.slaPausedAt = null;
      report.isLate = true; // Permanent SLA penalty (BR-007)
      report.updatedAt = now.toISOString();

      if (pendingDispute) {
        pendingDispute.decision = 'REOPENED';
        pendingDispute.auditorId = me.id;
        pendingDispute.auditorLabel = 'Auditor · Inspektorat Daerah';
        pendingDispute.auditNotes = input.auditNotes.trim();
        pendingDispute.reopenHours = hours;
        pendingDispute.resolvedAt = now.toISOString();
      }

      addAudit(store, {
        reportId: report.id,
        ticketCode: report.ticketCode,
        actorId: me.id,
        actorRole: 'INSPEKTORAT',
        actorLabel: 'Auditor · Inspektorat Daerah',
        actionType: 'AUDIT_REOPENED',
        fromStatus: 'DISPUTED',
        toStatus: 'REOPENED_BY_AUDIT',
        note: `Putusan Kerjakan Ulang (${hours} jam, penalti keterlambatan): ${input.auditNotes.trim()}`,
      });
    } else {
      report.status = 'CLOSED_BY_AUDIT';
      report.slaStoppedAt = now.toISOString();
      report.updatedAt = now.toISOString();

      if (pendingDispute) {
        pendingDispute.decision = 'CLOSED';
        pendingDispute.auditorId = me.id;
        pendingDispute.auditorLabel = 'Auditor · Inspektorat Daerah';
        pendingDispute.auditNotes = input.auditNotes.trim();
        pendingDispute.resolvedAt = now.toISOString();
      }

      addAudit(store, {
        reportId: report.id,
        ticketCode: report.ticketCode,
        actorId: me.id,
        actorRole: 'INSPEKTORAT',
        actorLabel: 'Auditor · Inspektorat Daerah',
        actionType: 'AUDIT_CLOSED',
        fromStatus: 'DISPUTED',
        toStatus: 'CLOSED_BY_AUDIT',
        note: `Putusan Klaim Petugas Sah: ${input.auditNotes.trim()}`,
      });
    }

    const unitAdmins = store.users
      .filter((u) => u.role === 'ADMIN_UNIT' && u.opdUnitId === report.opdUnitId)
      .map((u) => u.id);
    pushNotification(
      store,
      [report.reporterId, ...unitAdmins, ...(report.assignedOfficerId ? [report.assignedOfficerId] : [])],
      {
        reportId: report.id,
        ticketCode: report.ticketCode,
        title: 'Putusan sidang sengketa Inspektorat',
        message: `${report.title}: ${input.decision === 'REOPEN' ? 'Diperintahkan pengerjaan ulang.' : 'Klaim petugas dinyatakan sah.'}`,
      },
    );

    saveStore(store);
    return serializeReportForUser(report, me);
  },

  // Super Admin management (M11)
  async getSuperAdminData(): Promise<{
    users: User[];
    units: OpdUnit[];
    categories: Category[];
    districts: District[];
    villages: Village[];
    reports: Report[];
    auditLogs: AuditLog[];
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Super Admin yang dapat mengakses halaman ini.');
    }
    return {
      users: store.users,
      units: store.units,
      categories: store.categories,
      districts: store.districts,
      villages: store.villages,
      reports: store.reports
        .map((r) => serializeReportForUser(r, me))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
      auditLogs: store.auditLogs,
      serverTime: getServerTimeIso(),
    };
  },

  async listAdminReports(filter: AdminReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Super Admin yang dapat mengakses halaman ini.');
    }

    const groupStatuses: Record<BackendStatusGroup, TicketStatus[]> = {
      ACTIVE: [
        'SUBMITTED',
        'ROUTED_TO_UNIT',
        'IN_PROGRESS',
        'PENDING_CITIZEN_SIGN_OFF',
        'BUDGET_SCHEDULED',
        'DISPUTED',
        'REOPENED_BY_AUDIT',
      ],
      NOT_STARTED: ['SUBMITTED', 'ROUTED_TO_UNIT'],
      IN_PROGRESS: ['IN_PROGRESS', 'REOPENED_BY_AUDIT'],
      WAITING_CONFIRM: ['PENDING_CITIZEN_SIGN_OFF', 'DISPUTED'],
      BUDGET: ['BUDGET_SCHEDULED'],
      DISPUTED: ['DISPUTED'],
      DONE: ['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT'],
      REJECTED: ['REJECTED'],
    };

    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));

    const filtered = store.reports
      .filter((r) => {
        if (filter.statusGroup) {
          if (!groupStatuses[filter.statusGroup].includes(r.status)) return false;
        }
        if (filter.categoryId && r.categoryId !== filter.categoryId) return false;
        if (filter.opdUnitId && r.opdUnitId !== filter.opdUnitId) return false;
        if (filter.districtId && r.districtId !== filter.districtId) return false;
        if (filter.overdueOnly && !r.isSlaOverdue && !r.isMilestoneOverdue) return false;
        if (q) {
          return (
            r.ticketCode.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.descriptionSanitized.toLowerCase().includes(q) ||
            r.addressHint.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => serializeReportForUser(r, me))
      .sort((a, b) => {
        if (filter.sort === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (filter.sort === 'sla') {
          const aTime = a.slaDeadlineAt ? new Date(a.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bTime = b.slaDeadlineAt ? new Date(b.slaDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    return {
      reports: filtered.slice((currentPage - 1) * perPage, currentPage * perPage),
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async listAdminUsers(filter: AdminUsersFilter = {}): Promise<{
    users: User[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Hanya Super Admin yang dapat mengakses halaman ini.');
    }

    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 20));

    const filtered = store.users.filter((u) => {
      if (filter.role && u.role !== filter.role) return false;
      if (filter.opdUnitId && u.opdUnitId !== filter.opdUnitId) return false;
      if (filter.isActive !== undefined && u.isActive !== filter.isActive) return false;
      if (q) {
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    return {
      users: filtered.slice((currentPage - 1) * perPage, currentPage * perPage),
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async listAdminAuditLogs(filter: AdminAuditLogsFilter = {}): Promise<{
    auditLogs: AuditLog[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN' && me.role !== 'INSPEKTORAT') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    }

    const q = filter.q?.trim().toLowerCase() ?? '';
    const page = Math.max(1, filter.page ?? 1);
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 20));

    const filtered = store.auditLogs.filter((l) => {
      if (filter.actorRole && l.actorRole !== filter.actorRole) return false;
      if (filter.actionType && l.actionType !== filter.actionType) return false;
      if (q) {
        return (
          (l.ticketCode?.toLowerCase().includes(q) ?? false) ||
          l.actorLabel.toLowerCase().includes(q) ||
          l.note.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, lastPage);
    return {
      auditLogs: filtered.slice((currentPage - 1) * perPage, currentPage * perPage),
      meta: { currentPage, lastPage, perPage, total },
      serverTime: getServerTimeIso(),
    };
  },

  async superAdminListUnits(): Promise<OpdUnit[]> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const finalStatuses = new Set(['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT', 'REJECTED']);
    return store.units.map((u) => {
      const unitReports = store.reports.filter((r) => r.opdUnitId === u.id);
      const activeReportsCount = unitReports.filter((r) => !finalStatuses.has(r.status)).length;
      const completedReportsCount = unitReports.length - activeReportsCount;
      const usersCount = store.users.filter((usr) => usr.opdUnitId === u.id).length;
      return {
        ...u,
        usersCount,
        reportsCount: unitReports.length,
        activeReportsCount,
        completedReportsCount,
      };
    });
  },

  async superAdminListCategories(): Promise<Category[]> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    return [...store.categories];
  },

  async superAdminListLocations(): Promise<{
    locations: AdminLocationDistrict[];
    serverTime: string;
  }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') {
      throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    }
    const locations: AdminLocationDistrict[] = store.districts.map((d) => ({
      id: d.id,
      code: d.code ?? d.name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, ''),
      name: d.name,
      opdUnitId: d.opdUnitId ?? null,
      opdUnitName: d.opdUnitId
        ? (store.units.find((u) => u.id === d.opdUnitId)?.name ?? null)
        : null,
      lat: d.lat,
      lng: d.lng,
      villages: store.villages
        .filter((v) => v.districtId === d.id)
        .map((v) => ({
          id: v.id,
          districtId: v.districtId,
          name: v.name,
          kind: v.kind,
        })),
    }));
    return { locations, serverTime: getServerTimeIso() };
  },

  async superAdminCreateDistrict(input: {
    name: string;
    code: string;
    opdUnitId?: string | null;
    lat?: number | null;
    lng?: number | null;
  }): Promise<District> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const code = input.code.trim().toUpperCase();
    if (store.districts.some((d) => (d.code ?? '').toUpperCase() === code)) {
      throw new PastaraApiError(422, 'DUPLICATE_DISTRICT', 'Kode kecamatan sudah terdaftar.');
    }
    const district: District = {
      id: `dist-${Date.now()}`,
      code,
      name: input.name.trim(),
      opdUnitId: input.opdUnitId || null,
      lat: input.lat ?? -7.7188,
      lng: input.lng ?? 109.0154,
    };
    store.districts.push(district);
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Kecamatan baru ${district.name} (${code}) ditambahkan.`,
    });
    saveStore(store);
    return { ...district };
  },

  async superAdminUpdateDistrict(input: {
    id: string;
    name: string;
    code: string;
    opdUnitId?: string | null;
    lat?: number | null;
    lng?: number | null;
  }): Promise<District> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const district = store.districts.find((d) => d.id === input.id);
    if (!district) throw new PastaraApiError(404, 'NOT_FOUND', 'Kecamatan tidak ditemukan.');
    district.name = input.name.trim();
    district.code = input.code.trim().toUpperCase();
    if (input.opdUnitId !== undefined) district.opdUnitId = input.opdUnitId || null;
    if (input.lat !== undefined && input.lat !== null) district.lat = input.lat;
    if (input.lng !== undefined && input.lng !== null) district.lng = input.lng;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Data Kecamatan ${district.name} (${district.code}) diperbarui.`,
    });
    saveStore(store);
    return { ...district };
  },

  async superAdminCreateVillage(input: {
    districtId: string;
    name: string;
    kind: 'DESA' | 'KELURAHAN';
  }): Promise<Village> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const village: Village = {
      id: `vil-${Date.now()}`,
      districtId: input.districtId,
      name: input.name.trim(),
      kind: input.kind,
    };
    store.villages.push(village);
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Wilayah ${village.kind} ${village.name} ditambahkan.`,
    });
    saveStore(store);
    return { ...village };
  },

  async superAdminUpdateVillage(input: {
    id: string;
    districtId: string;
    name: string;
    kind: 'DESA' | 'KELURAHAN';
  }): Promise<Village> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const village = store.villages.find((v) => v.id === input.id);
    if (!village) throw new PastaraApiError(404, 'NOT_FOUND', 'Desa/Kelurahan tidak ditemukan.');
    village.districtId = input.districtId;
    village.name = input.name.trim();
    village.kind = input.kind;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Data ${village.kind} ${village.name} diperbarui.`,
    });
    saveStore(store);
    return { ...village };
  },

  async superAdminCreateUser(input: {
    name: string;
    email: string;
    phone?: string | null;
    password?: string;
    role: 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT';
    opdUnitId: string | null;
  }): Promise<{ user: User; tempPassword: string }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const normalized = input.email.trim().toLowerCase();
    if (store.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new PastaraApiError(422, 'DUPLICATE_EMAIL', 'Email sudah terdaftar.');
    }
    if ((input.role === 'ADMIN_UNIT' || input.role === 'PETUGAS') && !input.opdUnitId) {
      throw new PastaraApiError(422, 'UNIT_REQUIRED', 'Admin Unit dan Petugas wajib terikat pada satu unit kerja.');
    }
    const tempPassword = input.password?.trim() || `Pst${Math.random().toString(36).slice(2, 8).padEnd(6, 'x')}9`;
    const user: User = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      email: normalized,
      phone: input.phone?.trim() || undefined,
      role: input.role,
      opdUnitId: input.role === 'INSPEKTORAT' ? null : input.opdUnitId,
      isActive: true,
      createdAt: getServerTimeIso(),
    };
    store.users.unshift(user);
    store.passwords[normalized] = tempPassword;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'USER_CREATED',
      note: `Membuat akun internal ${user.name} (${user.role}).`,
    });
    saveStore(store);
    return { user, tempPassword };
  },

  async superAdminUpdateUser(input: {
    userId: string;
    name: string;
    phone?: string | null;
    role: 'WARGA' | 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT';
    opdUnitId: string | null;
  }): Promise<User> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const target = store.users.find((u) => u.id === input.userId);
    if (!target) throw new PastaraApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (target.id === me.id) {
      throw new PastaraApiError(409, 'SELF_EDIT_FORBIDDEN', 'Tidak dapat mengubah peran akun Super Admin yang sedang dipakai.');
    }
    if ((input.role === 'ADMIN_UNIT' || input.role === 'PETUGAS') && !input.opdUnitId) {
      throw new PastaraApiError(422, 'UNIT_REQUIRED', 'Admin Unit dan Petugas wajib terikat pada satu unit kerja.');
    }
    if (target.role === 'PETUGAS' && input.role !== 'PETUGAS') {
      const hasActiveTasks = store.reports.some(
        (r) =>
          r.assignedOfficerId === target.id &&
          (r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT'),
      );
      if (hasActiveTasks) {
        throw new PastaraApiError(
          409,
          'ACTIVE_TASKS_EXIST',
          'Petugas masih memiliki tugas aktif. Alihkan tugas terlebih dahulu sebelum mengubah perannya.',
        );
      }
    }
    target.name = input.name.trim() || target.name;
    if (input.phone !== undefined) {
      target.phone = input.phone?.trim() || undefined;
    }
    target.role = input.role;
    target.opdUnitId =
      input.role === 'ADMIN_UNIT' || input.role === 'PETUGAS' ? input.opdUnitId : null;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'USER_UPDATED',
      note: `Memperbarui data akun ${target.name} (${target.role}).`,
    });
    saveStore(store);
    return { ...target };
  },

  async superAdminResetPassword(userId: string): Promise<{ user: User; tempPassword: string }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const target = store.users.find((u) => u.id === userId);
    if (!target) throw new PastaraApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    const tempPassword = `Pst${Math.random().toString(36).slice(2, 8).padEnd(6, 'x')}8`;
    store.passwords[target.email.toLowerCase()] = tempPassword;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'USER_UPDATED',
      note: `Mereset kata sandi sementara untuk akun ${target.name} (${target.email}).`,
    });
    saveStore(store);
    return { user: { ...target }, tempPassword };
  },

  async superAdminToggleUserActive(userId: string, nextIsActive?: boolean): Promise<User> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const target = store.users.find((u) => u.id === userId);
    if (!target) throw new PastaraApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (target.id === me.id) throw new PastaraApiError(409, 'SELF_DEACTIVATE', 'Tidak dapat menonaktifkan akun sendiri.');

    const desired = nextIsActive ?? !target.isActive;
    if (!desired && target.role === 'PETUGAS') {
      const hasActiveTasks = store.reports.some(
        (r) =>
          r.assignedOfficerId === target.id &&
          (r.status === 'IN_PROGRESS' || r.status === 'REOPENED_BY_AUDIT'),
      );
      if (hasActiveTasks) {
        throw new PastaraApiError(
          409,
          'ACTIVE_TASKS_EXIST',
          'Petugas masih memiliki tugas aktif. Alihkan tugas terlebih dahulu sebelum menonaktifkan akun.',
        );
      }
    }

    target.isActive = desired;
    const action: AuditActionType = target.isActive ? 'USER_UPDATED' : 'USER_DEACTIVATED';
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: action,
      note: `${target.isActive ? 'Mengaktifkan' : 'Menonaktifkan'} akun ${target.name} (${target.email}).`,
    });
    saveStore(store);
    return { ...target };
  },

  async superAdminCreateCategory(input: {
    name: string;
    shortName: string;
    description: string;
    defaultUnitId: string;
    slaHours: 24 | 48 | 72;
    issueType: Category['issueType'];
    duplicateRadiusMeters: number;
    geotagToleranceMeters: number;
    recommendSecret: boolean;
  }): Promise<Category> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    if (input.duplicateRadiusMeters < 50 || input.duplicateRadiusMeters > 999) {
      throw new PastaraApiError(422, 'INVALID_RADIUS', 'Radius duplikat harus antara 50–999 meter.');
    }
    const nextNum = String(store.categories.length + 1).padStart(2, '0');
    const cat: Category = {
      id: `cat-${Date.now()}`,
      code: `CAT-${nextNum}`,
      name: input.name.trim(),
      shortName: input.shortName.trim() || input.name.trim(),
      description: input.description.trim(),
      defaultUnitId: input.defaultUnitId,
      slaHours: input.slaHours,
      issueType: input.issueType,
      duplicateRadiusMeters: input.duplicateRadiusMeters,
      geotagToleranceMeters: input.geotagToleranceMeters,
      recommendSecret: input.recommendSecret,
    };
    store.categories.push(cat);
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'CATEGORY_UPDATED',
      note: `Menambahkan kategori baru ${cat.name} (target ${cat.slaHours} jam).`,
    });
    saveStore(store);
    return { ...cat };
  },

  async superAdminUpdateCategory(input: {
    id: string;
    defaultUnitId: string;
    slaHours: 24 | 48 | 72;
    duplicateRadiusMeters: number;
    geotagToleranceMeters: number;
    recommendSecret: boolean;
  }): Promise<Category> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const cat = store.categories.find((c) => c.id === input.id);
    if (!cat) throw new PastaraApiError(404, 'NOT_FOUND', 'Kategori tidak ditemukan.');
    if (input.duplicateRadiusMeters < 50 || input.duplicateRadiusMeters > 999) {
      throw new PastaraApiError(422, 'INVALID_RADIUS', 'Radius duplikat harus antara 50–999 meter.');
    }
    cat.defaultUnitId = input.defaultUnitId;
    cat.slaHours = input.slaHours;
    cat.duplicateRadiusMeters = input.duplicateRadiusMeters;
    cat.geotagToleranceMeters = input.geotagToleranceMeters;
    cat.recommendSecret = input.recommendSecret;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'CATEGORY_UPDATED',
      note: `Memperbarui parameter kategori ${cat.name} (target ${cat.slaHours}j, radius ${cat.duplicateRadiusMeters} m). Berlaku untuk tiket baru.`,
    });
    saveStore(store);
    return { ...cat };
  },

  async superAdminCreateUnit(input: {
    name: string;
    code: string;
    level: OpdUnit['level'];
  }): Promise<OpdUnit> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const normalizedCode = input.code.trim().toUpperCase();
    if (store.units.some((u) => u.code.toUpperCase() === normalizedCode)) {
      throw new PastaraApiError(422, 'DUPLICATE_UNIT', 'Kode unit kerja sudah terdaftar.');
    }
    const unit: OpdUnit = {
      id: `unit-${Date.now()}`,
      code: normalizedCode,
      name: input.name.trim(),
      level: input.level,
      isActive: true,
    };
    store.units.push(unit);
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Menambahkan unit kerja baru ${unit.name} (${unit.code}).`,
    });
    saveStore(store);
    return { ...unit };
  },

  async superAdminUpdateUnit(input: {
    id: string;
    name: string;
    code: string;
    level: OpdUnit['level'];
  }): Promise<OpdUnit> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const unit = store.units.find((u) => u.id === input.id);
    if (!unit) throw new PastaraApiError(404, 'NOT_FOUND', 'Unit kerja tidak ditemukan.');
    unit.name = input.name.trim() || unit.name;
    unit.code = input.code.trim().toUpperCase() || unit.code;
    unit.level = input.level;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Memperbarui unit kerja ${unit.name} (${unit.code}).`,
    });
    saveStore(store);
    return { ...unit };
  },

  async superAdminToggleUnitActive(unitId: string, nextIsActive?: boolean): Promise<OpdUnit> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const unit = store.units.find((u) => u.id === unitId);
    if (!unit) throw new PastaraApiError(404, 'NOT_FOUND', 'Unit kerja tidak ditemukan.');
    const desired = nextIsActive ?? !unit.isActive;
    if (!desired) {
      const hasActive = store.reports.some(
        (r) =>
          r.opdUnitId === unit.id &&
          !['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT', 'REJECTED'].includes(r.status),
      );
      if (hasActive) {
        throw new PastaraApiError(
          409,
          'ACTIVE_TICKETS_EXIST',
          'Unit masih memiliki tiket aktif sehingga tidak dapat dinonaktifkan.',
        );
      }
    }
    unit.isActive = desired;
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `${unit.isActive ? 'Mengaktifkan' : 'Menonaktifkan'} unit ${unit.name}.`,
    });
    saveStore(store);
    return { ...unit };
  },

  async superAdminDeleteUnit(unitId: string): Promise<{ id: string; deleted: boolean }> {
    const store = loadStore();
    const me = requireAuth(store);
    if (me.role !== 'SUPER_ADMIN') throw new PastaraApiError(403, 'FORBIDDEN_ROLE', 'Akses ditolak.');
    const idx = store.units.findIndex((u) => u.id === unitId);
    if (idx === -1) throw new PastaraApiError(404, 'NOT_FOUND', 'Unit kerja tidak ditemukan.');
    const unit = store.units[idx];
    const activeCount = store.reports.filter(
      (r) =>
        r.opdUnitId === unit.id &&
        !['VERIFIED_CLOSED', 'AUTO_VERIFIED_CLOSED', 'CLOSED_BY_AUDIT', 'REJECTED'].includes(r.status),
    ).length;
    if (activeCount > 0) {
      throw new PastaraApiError(
        409,
        'ACTIVE_TICKETS_EXIST',
        `Dinas/unit kerja tidak dapat dihapus karena masih memiliki ${activeCount} laporan yang belum selesai.`,
      );
    }
    store.units.splice(idx, 1);
    addAudit(store, {
      reportId: null,
      actorId: me.id,
      actorRole: 'SUPER_ADMIN',
      actorLabel: 'Super Admin',
      actionType: 'UNIT_UPDATED',
      note: `Menghapus unit ${unit.name} (${unit.code}).`,
    });
    saveStore(store);
    return { id: unit.id, deleted: true };
  },

  // Notifications (M10)
  async getNotifications(): Promise<AppNotification[]> {
    const store = loadStore();
    const me = getCurrentUserFromStore(store);
    if (!me) return [];
    return store.notifications
      .filter((n) => n.userId === me.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getNotificationFeed(): Promise<{ items: AppNotification[]; unreadCount: number }> {
    const items = await this.getNotifications();
    return {
      items,
      unreadCount: items.filter((n) => !n.isRead).length,
    };
  },

  async markNotificationRead(id: string): Promise<void> {
    const store = loadStore();
    const me = requireAuth(store);
    const ntf = store.notifications.find((n) => n.id === id && n.userId === me.id);
    if (ntf) {
      ntf.isRead = true;
      saveStore(store);
    }
  },

  async markAllNotificationsRead(): Promise<void> {
    const store = loadStore();
    const me = requireAuth(store);
    store.notifications.forEach((n) => {
      if (n.userId === me.id) n.isRead = true;
    });
    saveStore(store);
  },
};
