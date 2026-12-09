import {
  apiRequest,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '@/services/httpClient';
import {
  mapAuditLog,
  mapCategory,
  mapDistrict,
  mapNotification,
  mapOpdUnit,
  mapReport,
  mapScorecard,
  mapUser,
  mapVillage,
  type RawCategoryResource,
  type RawDistrictResource,
  type RawNotificationResource,
  type RawOpdUnitResource,
  type RawReportResource,
  type RawScorecardResponse,
  type RawUserResource,
  type RawVillageResource,
} from '@/services/mappers';
import type { mockPastaraService } from '@/services/mockPastaraService';
import {
  PastaraApiError,
  type AppNotification,
  type AuditLog,
  type Category,
  type District,
  type GlobalStats,
  type OpdScorecardRow,
  type OpdUnit,
  type PaginationMeta,
  type PublicReportsFilter,
  type Report,
  type ScorecardQueryParams,
  type UpvoteResult,
  type User,
  type Village,
} from '@/types/pastara';

export type PastaraServiceContract = typeof mockPastaraService;

let lastServerTimeIso = new Date().toISOString();

function syncServerTime(iso?: string): string {
  if (iso) {
    lastServerTimeIso = iso;
  }
  return lastServerTimeIso;
}

function notImplementedYet(method: string): never {
  throw new PastaraApiError(
    501,
    'NOT_IMPLEMENTED',
    `Endpoint live untuk "${method}" belum diintegrasikan pada fase saat ini.`,
  );
}

/**
 * Live REST API service connected to pastara-api (/api/v1/*).
 * Populated incrementally across Integration Phases 1 through 5.
 */
export const livePastaraService: PastaraServiceContract = {
  getServerTime: () => lastServerTimeIso,

  // =========================================================================
  // Fase 1 — M01 Autentikasi & Profil
  // =========================================================================
  async getSessionUser(): Promise<User | null> {
    if (!getAuthToken()) {
      return null;
    }

    try {
      const res = await apiRequest<{
        user: RawUserResource;
        unread_notifications_count: number;
      }>('/auth/me');
      syncServerTime(res.serverTime);
      return mapUser(res.data.user);
    } catch (err) {
      if (err instanceof PastaraApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const res = await apiRequest<{ token: string; user: RawUserResource }>('/auth/login', {
      method: 'POST',
      body: {
        email: email.trim().toLowerCase(),
        password,
      },
      skipUnauthorizedHandler: true,
    });
    syncServerTime(res.serverTime);
    setAuthToken(res.data.token);
    return {
      user: mapUser(res.data.user),
      token: res.data.token,
    };
  },

  async registerWarga(input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    passwordConfirmation?: string;
  }): Promise<{ user: User; token: string }> {
    const trimmedPhone = input.phone?.trim();
    const res = await apiRequest<{ token: string; user: RawUserResource }>('/auth/register', {
      method: 'POST',
      body: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        phone: trimmedPhone ? trimmedPhone : null,
        password: input.password,
        password_confirmation: input.passwordConfirmation ?? input.password,
      },
      skipUnauthorizedHandler: true,
    });
    syncServerTime(res.serverTime);
    setAuthToken(res.data.token);
    return {
      user: mapUser(res.data.user),
      token: res.data.token,
    };
  },

  async logout(): Promise<void> {
    try {
      if (getAuthToken()) {
        const res = await apiRequest<{ message: string }>('/auth/logout', {
          method: 'POST',
          skipUnauthorizedHandler: true,
        });
        syncServerTime(res.serverTime);
      }
    } catch {
      // Ignore network/401 errors during logout; local token must always be cleared
    } finally {
      clearAuthToken();
    }
  },

  async updateProfile(input: { name: string; phone?: string }): Promise<User> {
    const trimmedPhone = input.phone?.trim();
    const res = await apiRequest<RawUserResource>('/auth/profile', {
      method: 'PATCH',
      body: {
        name: input.name.trim(),
        phone: trimmedPhone ? trimmedPhone : null,
      },
    });
    syncServerTime(res.serverTime);
    return mapUser(res.data);
  },

  async changePassword(input: {
    oldPassword: string;
    newPassword: string;
    confirmPassword?: string;
  }): Promise<void> {
    const res = await apiRequest<{ message: string }>('/auth/password', {
      method: 'PUT',
      body: {
        current_password: input.oldPassword,
        password: input.newPassword,
        password_confirmation: input.confirmPassword ?? input.newPassword,
      },
    });
    syncServerTime(res.serverTime);
  },

  // =========================================================================
  // Fase 2 — M02 Public Portal, Map, Scorecard, Tracking & Master Data
  // =========================================================================
  async getMasterData(): Promise<{
    units: OpdUnit[];
    categories: Category[];
    districts: District[];
    villages: Village[];
    serverTime: string;
  }> {
    const res = await apiRequest<{
      categories: RawCategoryResource[];
      opd_units: RawOpdUnitResource[];
      districts: RawDistrictResource[];
      villages: RawVillageResource[];
    }>('/public/reference-data');
    const serverTime = syncServerTime(res.serverTime);

    return {
      units: (res.data.opd_units ?? []).map(mapOpdUnit),
      categories: (res.data.categories ?? []).map(mapCategory),
      districts: (res.data.districts ?? []).map(mapDistrict),
      villages: (res.data.villages ?? []).map(mapVillage),
      serverTime,
    };
  },

  async getPublicPortalData(): Promise<{
    reports: Report[];
    stats: GlobalStats;
    scorecards: OpdScorecardRow[];
    serverTime: string;
  }> {
    const [scorecardRes, heroRes, recentRes] = await Promise.all([
      apiRequest<RawScorecardResponse>('/public/scorecard', {
        query: { sort: 'compliance_desc' },
      }),
      apiRequest<RawReportResource[]>('/public/reports', {
        query: { has_after_photo: 1, per_page: 1, sort: 'latest' },
      }),
      apiRequest<RawReportResource[]>('/public/reports', {
        query: { per_page: 20, sort: 'latest' },
      }),
    ]);

    const serverTime = syncServerTime(
      recentRes.serverTime ?? scorecardRes.serverTime ?? heroRes.serverTime,
    );
    const { stats, scorecards } = mapScorecard(scorecardRes.data);

    const seenIds = new Set<string>();
    const combined: Report[] = [];
    for (const raw of [...(heroRes.data ?? []), ...(recentRes.data ?? [])]) {
      const mapped = mapReport(raw, serverTime);
      if (!seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        combined.push(mapped);
      }
    }

    return {
      reports: combined,
      stats,
      scorecards,
      serverTime,
    };
  },

  async browsePublicReports(filter: PublicReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const sortMap: Record<NonNullable<PublicReportsFilter['sortBy']>, string> = {
      newest: 'latest',
      upvotes: 'upvotes',
      sla: 'sla',
    };

    const res = await apiRequest<RawReportResource[]>('/public/reports', {
      query: {
        q: filter.q?.trim() || undefined,
        category_id: filter.categoryId || undefined,
        status: filter.status || undefined,
        status_group: !filter.status ? filter.statusGroup || undefined : undefined,
        opd_unit_id: filter.opdUnitId || undefined,
        district_id: filter.districtId || undefined,
        overdue_only: filter.overdueOnly ? 1 : undefined,
        has_after_photo: filter.hasAfterPhoto ? 1 : undefined,
        sort: filter.sortBy ? sortMap[filter.sortBy] : 'latest',
        page: filter.page ?? 1,
        per_page: filter.perPage ?? 20,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const reports = (res.data ?? []).map((raw) => mapReport(raw, serverTime));
    const meta: PaginationMeta = res.meta ?? {
      currentPage: filter.page ?? 1,
      lastPage: 1,
      perPage: filter.perPage ?? 20,
      total: reports.length,
    };

    return { reports, meta, serverTime };
  },

  async getPublicMapMarkers(
    filter: Omit<PublicReportsFilter, 'q' | 'sortBy' | 'page' | 'perPage'> = {},
  ): Promise<{
    reports: Report[];
    serverTime: string;
  }> {
    const res = await apiRequest<RawReportResource[]>('/public/map-markers', {
      query: {
        category_id: filter.categoryId || undefined,
        status: filter.status || undefined,
        status_group: !filter.status ? filter.statusGroup || undefined : undefined,
        opd_unit_id: filter.opdUnitId || undefined,
        district_id: filter.districtId || undefined,
        overdue_only: filter.overdueOnly ? 1 : undefined,
      },
    });
    const serverTime = syncServerTime(res.serverTime);

    return {
      reports: (res.data ?? []).map((raw) => mapReport(raw, serverTime)),
      serverTime,
    };
  },

  async getPublicScorecard(params: ScorecardQueryParams = {}): Promise<{
    stats: GlobalStats;
    scorecards: OpdScorecardRow[];
    period: { month: number | null; year: number | null };
    serverTime: string;
  }> {
    const res = await apiRequest<
      RawScorecardResponse & {
        period?: { month: number | null; year: number | null };
      }
    >('/public/scorecard', {
      query: {
        month: params.month ?? undefined,
        year: params.year ?? undefined,
        sort: params.sort ?? 'compliance_desc',
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const { stats, scorecards } = mapScorecard(res.data);

    return {
      stats,
      scorecards,
      period: {
        month: res.data.period?.month ?? params.month ?? null,
        year: res.data.period?.year ?? params.year ?? null,
      },
      serverTime,
    };
  },

  async getReportDetail(
    idOrCode: string,
    secretToken?: string,
  ): Promise<{ report: Report; auditLogs: AuditLog[]; serverTime: string; canSignOffByToken: boolean }> {
    const cleanCode = idOrCode.trim().toUpperCase();
    const cleanToken = secretToken?.trim().toUpperCase();

    if (cleanToken) {
      const tracked = await this.trackTicket(cleanCode, cleanToken);
      if (tracked.requiresToken) {
        throw new PastaraApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan atau token tidak valid.');
      }
      return {
        report: tracked.report,
        auditLogs: tracked.auditLogs,
        serverTime: tracked.serverTime,
        canSignOffByToken: tracked.canSignOffByToken,
      };
    }

    const endpoint = getAuthToken()
      ? `/reports/${encodeURIComponent(cleanCode)}`
      : `/public/reports/${encodeURIComponent(cleanCode)}`;

    const res = await apiRequest<RawReportResource>(endpoint);
    const serverTime = syncServerTime(res.serverTime);
    const report = mapReport(res.data, serverTime);
    const auditLogs = (res.data.audit_timeline ?? []).map((item) =>
      mapAuditLog(item, report.id, report.ticketCode),
    );

    return {
      report,
      auditLogs,
      serverTime,
      canSignOffByToken: false,
    };
  },

  async trackTicket(
    ticketCode: string,
    secretToken?: string,
  ): Promise<
    | { requiresToken: true; ticketCode: string }
    | { requiresToken: false; report: Report; auditLogs: AuditLog[]; serverTime: string; canSignOffByToken: boolean }
  > {
    const cleanCode = ticketCode.trim().toUpperCase();
    const cleanToken = secretToken?.trim().toUpperCase();

    const res = await apiRequest<{
      requires_secret_token: boolean;
      ticket_code: string;
      report?: RawReportResource;
    }>('/public/track', {
      method: 'POST',
      body: {
        ticket_code: cleanCode,
        ...(cleanToken ? { secret_token: cleanToken } : {}),
      },
    });
    const serverTime = syncServerTime(res.serverTime);

    if (res.data.requires_secret_token || !res.data.report) {
      return {
        requiresToken: true,
        ticketCode: res.data.ticket_code || cleanCode,
      };
    }

    const report = mapReport(res.data.report, serverTime);
    const auditLogs = (res.data.report.audit_timeline ?? []).map((item) =>
      mapAuditLog(item, report.id, report.ticketCode),
    );

    return {
      requiresToken: false,
      report,
      auditLogs,
      serverTime,
      canSignOffByToken: Boolean(cleanToken && report.isSecret && report.permissions?.canSignOff),
    };
  },

  // =========================================================================
  // Fase 3 — M03 & M06 Citizen Reporting, Escrow Sign-Off & Rating
  // =========================================================================
  checkNearbyDuplicates: () => notImplementedYet('checkNearbyDuplicates'),
  createReport: () => notImplementedYet('createReport'),

  async upvoteReport(reportId: string): Promise<UpvoteResult> {
    const res = await apiRequest<{
      report_id: number | string;
      ticket_code: string;
      upvote_count: number;
      is_watching: boolean;
    }>(`/reports/${encodeURIComponent(reportId)}/upvote`, {
      method: 'POST',
    });
    syncServerTime(res.serverTime);

    return {
      reportId: String(res.data.report_id),
      ticketCode: res.data.ticket_code,
      upvoteCount: Number(res.data.upvote_count),
      isWatching: Boolean(res.data.is_watching),
    };
  },
  toggleWatchReport: () => notImplementedYet('toggleWatchReport'),
  getWargaDashboard: () => notImplementedYet('getWargaDashboard'),
  submitCitizenSignOff: () => notImplementedYet('submitCitizenSignOff'),
  submitMicroRating: () => notImplementedYet('submitMicroRating'),

  // =========================================================================
  // Fase 4 — M04 Admin Unit
  // =========================================================================
  getAdminUnitWorkspace: () => notImplementedYet('getAdminUnitWorkspace'),
  adminAssignTrack1: () => notImplementedYet('adminAssignTrack1'),
  adminScheduleApbd: () => notImplementedYet('adminScheduleApbd'),
  adminUpdateMilestone: () => notImplementedYet('adminUpdateMilestone'),
  adminStartApbdExecution: () => notImplementedYet('adminStartApbdExecution'),
  adminReroute: () => notImplementedYet('adminReroute'),
  adminReject: () => notImplementedYet('adminReject'),
  adminChangeOfficer: () => notImplementedYet('adminChangeOfficer'),

  // =========================================================================
  // Fase 4 — M05 Field Officer
  // =========================================================================
  getPetugasTasks: () => notImplementedYet('getPetugasTasks'),
  petugasAddProgress: () => notImplementedYet('petugasAddProgress'),
  petugasUploadAfterEvidence: () => notImplementedYet('petugasUploadAfterEvidence'),

  // =========================================================================
  // Fase 5 — M08 Inspectorate
  // =========================================================================
  getInspektoratDashboard: () => notImplementedYet('getInspektoratDashboard'),
  inspektoratRuleDispute: () => notImplementedYet('inspektoratRuleDispute'),

  // =========================================================================
  // Fase 5 — M11 Super Admin
  // =========================================================================
  getSuperAdminData: () => notImplementedYet('getSuperAdminData'),
  superAdminCreateUser: () => notImplementedYet('superAdminCreateUser'),
  superAdminUpdateUser: () => notImplementedYet('superAdminUpdateUser'),
  superAdminResetPassword: () => notImplementedYet('superAdminResetPassword'),
  superAdminToggleUserActive: () => notImplementedYet('superAdminToggleUserActive'),
  superAdminCreateCategory: () => notImplementedYet('superAdminCreateCategory'),
  superAdminUpdateCategory: () => notImplementedYet('superAdminUpdateCategory'),
  superAdminCreateUnit: () => notImplementedYet('superAdminCreateUnit'),
  superAdminUpdateUnit: () => notImplementedYet('superAdminUpdateUnit'),
  superAdminToggleUnitActive: () => notImplementedYet('superAdminToggleUnitActive'),

  // =========================================================================
  // Fase 1 — M10 Notifications In-App
  // =========================================================================
  async getNotifications(): Promise<AppNotification[]> {
    const feed = await this.getNotificationFeed();
    return feed.items;
  },

  async getNotificationFeed(): Promise<{ items: AppNotification[]; unreadCount: number }> {
    if (!getAuthToken()) {
      return { items: [], unreadCount: 0 };
    }

    const res = await apiRequest<{
      unread_count: number;
      items: RawNotificationResource[];
    }>('/notifications', {
      query: { per_page: 20 },
    });
    syncServerTime(res.serverTime);

    return {
      items: (res.data.items ?? []).map((item) => mapNotification(item)),
      unreadCount: Number(res.data.unread_count ?? 0),
    };
  },

  async markNotificationRead(id: string): Promise<void> {
    const numericId = Number(id);
    const res = await apiRequest<{ marked_count: number; unread_count: number }>(
      '/notifications/read-all',
      {
        method: 'POST',
        body: {
          notification_ids: Number.isFinite(numericId) && numericId > 0 ? [numericId] : [],
        },
      },
    );
    syncServerTime(res.serverTime);
  },

  async markAllNotificationsRead(): Promise<void> {
    const res = await apiRequest<{ marked_count: number; unread_count: number }>(
      '/notifications/read-all',
      {
        method: 'POST',
        body: {},
      },
    );
    syncServerTime(res.serverTime);
  },
};
