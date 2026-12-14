import {
  apiRequest,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '@/services/httpClient';
import {
  mapAdminLocationDistrict,
  mapAuditLog,
  mapCategory,
  mapDashboardOverview,
  mapDistrict,
  mapNotification,
  mapOpdUnit,
  mapReport,
  mapScorecard,
  mapUser,
  mapVillage,
  type RawAdminLocationDistrict,
  type RawAuditItem,
  type RawCategoryResource,
  type RawDashboardOverviewResponse,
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
  type AdminAuditLogsFilter,
  type AdminLocationDistrict,
  type AdminReportsFilter,
  type AdminUsersFilter,
  type AppNotification,
  type AuditLog,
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
  type ScorecardQueryParams,
  type UnitReportsFilter,
  type UpvoteResult,
  type User,
  type Village,
  type WatchResult,
} from '@/types/pastara';

export type PastaraServiceContract = typeof mockPastaraService;

let lastServerTimeIso = new Date().toISOString();

function syncServerTime(iso?: string): string {
  if (iso) {
    lastServerTimeIso = iso;
  }
  return lastServerTimeIso;
}

function generateCompliantTempPassword(): string {
  const random = Math.random().toString(36).slice(2, 8).padEnd(6, 'x');
  return `Pst${random}9`;
}

function toOptionalPositiveInt(value?: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Live REST API service connected to pastara-api (/api/v1/*).
 * Full coverage across Integration Phases 1 through 5.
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
        email: email.trim(),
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

  async uploadProfileAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await apiRequest<RawUserResource>('/auth/avatar', {
      method: 'POST',
      formData,
    });
    syncServerTime(res.serverTime);
    return mapUser(res.data);
  },

  async deleteProfileAvatar(): Promise<User> {
    const res = await apiRequest<RawUserResource>('/auth/avatar', {
      method: 'DELETE',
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
        status_group: !filter.status && filter.statusGroup ? filter.statusGroup.toLowerCase() : undefined,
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
        status_group: !filter.status && filter.statusGroup ? filter.statusGroup.toLowerCase() : undefined,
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
  // Fase 3 — M03 & M06 Citizen Reporting, Dashboard Overview, Sign-Off & Rating
  // =========================================================================
  async checkNearbyDuplicates(params: {
    categoryId: string;
    latitude: number;
    longitude: number;
  }): Promise<NearbyMatch[]> {
    const res = await apiRequest<{
      radius_m: number;
      matches: Array<RawReportResource & { distance_m: number }>;
    }>('/reports/nearby', {
      query: {
        category_id: params.categoryId,
        latitude: params.latitude,
        longitude: params.longitude,
      },
    });
    const serverTime = syncServerTime(res.serverTime);

    return (res.data.matches ?? []).map((item) => ({
      report: mapReport(item, serverTime),
      distanceMeters: Number(item.distance_m ?? 0),
    }));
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
    const files = input.photoFiles ?? [];
    if (files.length < 1 || files.length > 3) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Wajib mengunggah 1 sampai 3 file foto kondisi lapangan (JPG/PNG/WEBP).',
      );
    }

    const formData = new FormData();
    formData.append('category_id', String(input.categoryId));
    formData.append('district_id', String(input.districtId));
    formData.append('village_id', String(input.villageId));
    formData.append('latitude', String(input.latitude));
    formData.append('longitude', String(input.longitude));
    if (input.addressHint.trim()) {
      formData.append('address_detail', input.addressHint.trim());
    }
    if (input.title?.trim()) {
      formData.append('title', input.title.trim());
    }
    formData.append('description', input.description.trim());
    formData.append('is_secret', input.isSecret ? '1' : '0');
    for (const file of files) {
      formData.append('photos[]', file);
    }

    const res = await apiRequest<
      RawReportResource & {
        secret_token?: string;
      }
    >('/reports', {
      method: 'POST',
      formData,
    });
    const serverTime = syncServerTime(res.serverTime);

    const mapped = mapReport(
      {
        ...res.data,
        title: res.data.title ?? input.title?.trim() ?? 'Laporan Warga',
        category: res.data.category ?? { id: input.categoryId },
        location: res.data.location ?? {
          latitude: input.latitude,
          longitude: input.longitude,
          district: { id: input.districtId },
          village: { id: input.villageId },
          address_detail: input.addressHint.trim() || null,
        },
      },
      serverTime,
    );

    return {
      report: mapped,
      secretToken: res.data.secret_token,
    };
  },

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

  async toggleWatchReport(reportId: string, isWatching = false): Promise<WatchResult> {
    const res = await apiRequest<{
      report_id: number | string;
      ticket_code: string;
      is_watching: boolean;
    }>(`/reports/${encodeURIComponent(reportId)}/watch`, {
      method: 'PATCH',
      body: {
        is_watching: isWatching,
      },
    });
    syncServerTime(res.serverTime);

    return {
      reportId: String(res.data.report_id),
      ticketCode: res.data.ticket_code,
      isWatching: Boolean(res.data.is_watching),
    };
  },

  async getDashboardOverview(days = 10): Promise<DashboardOverviewData> {
    const res = await apiRequest<RawDashboardOverviewResponse>('/dashboard/overview', {
      query: { days },
    });
    syncServerTime(res.serverTime);
    return mapDashboardOverview(res.data);
  },

  async listCitizenReports(filter: CitizenReportsFilter): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const res = await apiRequest<RawReportResource[]>('/citizen/reports', {
      query: {
        tab: filter.tab,
        q: filter.q?.trim() || undefined,
        status_group: filter.statusGroup ? filter.statusGroup.toLowerCase() : undefined,
        sort: filter.sort === 'oldest' ? 'oldest' : 'latest',
        page: filter.page ?? 1,
        per_page: filter.perPage ?? 10,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const reports = (res.data ?? []).map((raw) => mapReport(raw, serverTime));
    const meta: PaginationMeta = res.meta ?? {
      currentPage: filter.page ?? 1,
      lastPage: 1,
      perPage: filter.perPage ?? 10,
      total: reports.length,
    };

    return { reports, meta, serverTime };
  },

  async getWargaDashboard(): Promise<{ own: Report[]; watched: Report[]; serverTime: string }> {
    const [ownRes, watchedRes] = await Promise.all([
      apiRequest<RawReportResource[]>('/citizen/reports', {
        query: { tab: 'mine', per_page: 50, sort: 'latest' },
      }),
      apiRequest<RawReportResource[]>('/citizen/reports', {
        query: { tab: 'watching', per_page: 50, sort: 'latest' },
      }),
    ]);
    const serverTime = syncServerTime(ownRes.serverTime ?? watchedRes.serverTime);

    return {
      own: (ownRes.data ?? []).map((raw) => mapReport(raw, serverTime)),
      watched: (watchedRes.data ?? []).map((raw) => mapReport(raw, serverTime)),
      serverTime,
    };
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
    const code = (input.ticketCode ?? input.reportId).trim().toUpperCase();
    const cleanToken = input.secretToken?.trim().toUpperCase();

    if (input.decision === 'APPROVE') {
      const res = await apiRequest<RawReportResource>(
        `/reports/${encodeURIComponent(code)}/sign-off/approve`,
        {
          method: 'POST',
          body: cleanToken ? { secret_token: cleanToken } : {},
        },
      );
      const serverTime = syncServerTime(res.serverTime);
      return mapReport(res.data, serverTime);
    }

    const files = input.counterPhotoFiles ?? [];
    if (files.length < 1 || files.length > 3) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Wajib mengunggah 1 sampai 3 foto kondisi lapangan terbaru untuk mengajukan veto.',
      );
    }

    const formData = new FormData();
    formData.append('reason', (input.reason ?? '').trim());
    for (const file of files) {
      formData.append('photos[]', file);
    }
    if (cleanToken) {
      formData.append('secret_token', cleanToken);
    }

    const res = await apiRequest<RawReportResource>(
      `/reports/${encodeURIComponent(code)}/sign-off/reject`,
      {
        method: 'POST',
        formData,
      },
    );
    const serverTime = syncServerTime(res.serverTime);
    return mapReport(res.data, serverTime);
  },

  async submitMicroRating(input: {
    reportId: string;
    ticketCode?: string;
    speedScore: number;
    physicalQualityScore: number;
    comment?: string;
    secretToken?: string;
  }): Promise<RatingSubmissionResult> {
    const code = (input.ticketCode ?? input.reportId).trim().toUpperCase();
    const cleanToken = input.secretToken?.trim().toUpperCase();
    const trimmedComment = input.comment?.trim();

    const res = await apiRequest<{
      report_id: number | string;
      ticket_code: string;
      speed_score: number;
      physical_quality_score: number;
      comment?: string | null;
      created_at: string;
    }>(`/reports/${encodeURIComponent(code)}/rating`, {
      method: 'POST',
      body: {
        speed_score: input.speedScore,
        physical_quality_score: input.physicalQualityScore,
        comment: trimmedComment ? trimmedComment : null,
        ...(cleanToken ? { secret_token: cleanToken } : {}),
      },
    });
    syncServerTime(res.serverTime);

    return {
      reportId: String(res.data.report_id),
      ticketCode: res.data.ticket_code,
      speedScore: Number(res.data.speed_score),
      physicalQualityScore: Number(res.data.physical_quality_score),
      comment: res.data.comment ?? undefined,
      createdAt: res.data.created_at,
    };
  },

  // =========================================================================
  // Fase 4 — M04 Admin Unit
  // =========================================================================
  async getAdminUnitWorkspace(): Promise<{
    unit: OpdUnit;
    reports: Report[];
    officers: User[];
    serverTime: string;
  }> {
    const [meRes, reportsRes, officersRes, masterRes] = await Promise.all([
      apiRequest<{ user: RawUserResource }>('/auth/me'),
      apiRequest<RawReportResource[]>('/unit/reports', {
        query: { per_page: 50, sort: 'latest' },
      }),
      apiRequest<
        Array<{
          id: number | string;
          name: string;
          email: string;
          phone?: string | null;
          active_tasks_count?: number;
        }>
      >('/unit/officers'),
      apiRequest<{ opd_units: RawOpdUnitResource[] }>('/public/reference-data'),
    ]);

    const serverTime = syncServerTime(reportsRes.serverTime ?? meRes.serverTime);
    const me = mapUser(meRes.data.user);
    const matchedUnit = (masterRes.data.opd_units ?? [])
      .map(mapOpdUnit)
      .find((u) => u.id === me.opdUnitId);

    const unit: OpdUnit = matchedUnit ?? {
      id: me.opdUnitId ?? '0',
      code: 'UNIT',
      name: 'Unit Kerja',
      level: 'OPD',
      isActive: true,
    };

    const officers: User[] = (officersRes.data ?? []).map((o) => ({
      id: String(o.id),
      name: o.name,
      email: o.email,
      phone: o.phone ?? undefined,
      role: 'PETUGAS',
      opdUnitId: me.opdUnitId,
      isActive: true,
      activeTasksCount: Number(o.active_tasks_count ?? 0),
      createdAt: serverTime,
    }));

    return {
      unit,
      reports: (reportsRes.data ?? []).map((raw) => mapReport(raw, serverTime)),
      officers,
      serverTime,
    };
  },

  async listUnitReports(filter: UnitReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const res = await apiRequest<RawReportResource[]>('/unit/reports', {
      query: {
        tab: filter.tab || undefined,
        category_id: filter.categoryId || undefined,
        overdue_only: filter.overdueOnly ? 1 : undefined,
        q: filter.q?.trim() || undefined,
        sort: filter.sort === 'oldest' ? 'oldest' : filter.sort === 'sla' ? 'sla' : 'latest',
        page: filter.page ?? 1,
        per_page: filter.perPage ?? 10,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const reports = (res.data ?? []).map((raw) => mapReport(raw, serverTime));
    const meta: PaginationMeta = res.meta ?? {
      currentPage: filter.page ?? 1,
      lastPage: 1,
      perPage: filter.perPage ?? 10,
      total: reports.length,
    };

    return { reports, meta, serverTime };
  },

  async adminAssignTrack1(input: {
    reportId: string;
    officerId: string;
    note?: string;
  }): Promise<Report> {
    const trimmedNote = input.note?.trim();
    const res = await apiRequest<RawReportResource>(
      `/unit/reports/${encodeURIComponent(input.reportId)}/assign`,
      {
        method: 'POST',
        body: {
          officer_id: Number(input.officerId),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
      },
    );
    const serverTime = syncServerTime(res.serverTime);
    return mapReport(res.data, serverTime);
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
    const path = `/unit/reports/${encodeURIComponent(input.reportId)}/schedule-apbd`;

    if (input.documentProofFile) {
      const formData = new FormData();
      formData.append('fiscal_year', String(input.fiscalYear));
      formData.append('proposal_ref_number', input.proposalRefNumber.trim());
      formData.append('target_quarter', input.targetQuarter);
      if (input.estimatedBudget !== null && input.estimatedBudget !== undefined) {
        formData.append('estimated_budget', String(input.estimatedBudget));
      }
      formData.append('note', input.notes.trim());
      formData.append('document_proof', input.documentProofFile);

      const res = await apiRequest<RawReportResource>(path, {
        method: 'POST',
        formData,
      });
      return mapReport(res.data, syncServerTime(res.serverTime));
    }

    const res = await apiRequest<RawReportResource>(path, {
      method: 'POST',
      body: {
        fiscal_year: input.fiscalYear,
        proposal_ref_number: input.proposalRefNumber.trim(),
        target_quarter: input.targetQuarter,
        estimated_budget: input.estimatedBudget ?? null,
        note: input.notes.trim(),
      },
    });
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  async adminUpdateMilestone(input: {
    reportId: string;
    quarterLabel?: string;
    note: string;
    documentName?: string | null;
    documentProofFile?: File | null;
    attachmentFile?: File | null;
  }): Promise<Report> {
    const now = new Date();
    const fallbackQuarter = `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
    const quarterLabel = input.quarterLabel?.trim() || fallbackQuarter;
    const path = `/unit/reports/${encodeURIComponent(input.reportId)}/apbd-milestones`;

    if (input.documentProofFile || input.attachmentFile) {
      const formData = new FormData();
      formData.append('quarter_label', quarterLabel);
      formData.append('progress_note', input.note.trim());
      if (input.documentProofFile) {
        formData.append('document_proof', input.documentProofFile);
      }
      if (input.attachmentFile) {
        formData.append('attachment', input.attachmentFile);
      }

      const res = await apiRequest<RawReportResource>(path, {
        method: 'POST',
        formData,
      });
      return mapReport(res.data, syncServerTime(res.serverTime));
    }

    const res = await apiRequest<RawReportResource>(path, {
      method: 'POST',
      body: {
        quarter_label: quarterLabel,
        progress_note: input.note.trim(),
      },
    });
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  async adminStartApbdExecution(input: {
    reportId: string;
    targetDate: string;
    officerId: string;
    note?: string;
  }): Promise<Report> {
    const trimmedNote = input.note?.trim();
    const res = await apiRequest<RawReportResource>(
      `/unit/reports/${encodeURIComponent(input.reportId)}/start-execution`,
      {
        method: 'POST',
        body: {
          execution_target_date: input.targetDate,
          officer_id: Number(input.officerId),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
      },
    );
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  async adminReroute(input: {
    reportId: string;
    targetUnitId: string;
    newCategoryId?: string;
    reason: string;
  }): Promise<Report> {
    const res = await apiRequest<RawReportResource>(
      `/unit/reports/${encodeURIComponent(input.reportId)}/reroute`,
      {
        method: 'POST',
        body: {
          target_opd_unit_id: Number(input.targetUnitId),
          new_category_id: input.newCategoryId ? Number(input.newCategoryId) : null,
          note: input.reason.trim(),
        },
      },
    );
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  async adminReject(input: {
    reportId: string;
    reasonCode: string;
    explanation: string;
  }): Promise<Report> {
    const res = await apiRequest<RawReportResource>(
      `/unit/reports/${encodeURIComponent(input.reportId)}/reject`,
      {
        method: 'POST',
        body: {
          reason_code: input.reasonCode,
          note: input.explanation.trim(),
        },
      },
    );
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  async adminChangeOfficer(input: {
    reportId: string;
    newOfficerId: string;
    reason: string;
  }): Promise<Report> {
    const res = await apiRequest<RawReportResource>(
      `/unit/reports/${encodeURIComponent(input.reportId)}/reassign-officer`,
      {
        method: 'PATCH',
        body: {
          officer_id: Number(input.newOfficerId),
          reason: input.reason.trim(),
        },
      },
    );
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  // =========================================================================
  // Fase 4 — M05 Field Officer
  // =========================================================================
  async getPetugasTasks(): Promise<{
    reports: Report[];
    allAssignedReports: Report[];
    serverTime: string;
  }> {
    const [activeRes, historyRes] = await Promise.all([
      apiRequest<RawReportResource[]>('/officer/tasks', {
        query: { status: 'active', per_page: 50 },
      }),
      apiRequest<RawReportResource[]>('/officer/tasks', {
        query: { status: 'history', per_page: 50 },
      }),
    ]);

    const serverTime = syncServerTime(activeRes.serverTime ?? historyRes.serverTime);
    const active = (activeRes.data ?? []).map((raw) => mapReport(raw, serverTime));
    const history = (historyRes.data ?? []).map((raw) => mapReport(raw, serverTime));

    const seen = new Set<string>();
    const allAssignedReports: Report[] = [];
    for (const r of [...active, ...history]) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        allAssignedReports.push(r);
      }
    }

    return {
      reports: active,
      allAssignedReports,
      serverTime,
    };
  },

  async listOfficerTasks(filter: OfficerTasksFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const res = await apiRequest<RawReportResource[]>('/officer/tasks', {
      query: {
        status: filter.status || 'active',
        q: filter.q?.trim() || undefined,
        page: filter.page ?? 1,
        per_page: filter.perPage ?? 10,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const reports = (res.data ?? []).map((raw) => mapReport(raw, serverTime));
    const meta: PaginationMeta = res.meta ?? {
      currentPage: filter.page ?? 1,
      lastPage: 1,
      perPage: filter.perPage ?? 10,
      total: reports.length,
    };

    return { reports, meta, serverTime };
  },

  async petugasAddProgress(input: {
    reportId: string;
    note: string;
    photoDataUrls?: string[];
    photoFiles?: File[];
  }): Promise<Report> {
    const path = `/officer/tasks/${encodeURIComponent(input.reportId)}/progress`;
    const files = input.photoFiles ?? [];

    if (files.length > 0) {
      const formData = new FormData();
      formData.append('note', input.note.trim());
      for (const file of files) {
        formData.append('photos[]', file);
      }
      const res = await apiRequest<RawReportResource>(path, {
        method: 'POST',
        formData,
      });
      return mapReport(res.data, syncServerTime(res.serverTime));
    }

    const res = await apiRequest<RawReportResource>(path, {
      method: 'POST',
      body: {
        note: input.note.trim(),
      },
    });
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  async petugasUploadAfterEvidence(input: {
    reportId: string;
    actionNote: string;
    photoDataUrls: string[];
    photoFiles?: File[];
    capturedLat?: number | null;
    capturedLng?: number | null;
  }): Promise<{ report: Report; geotagWarning: boolean; distanceMeters: number | null }> {
    const files = input.photoFiles ?? [];
    if (files.length < 1 || files.length > 3) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Wajib mengunggah 1 sampai 3 foto hasil perbaikan (JPG/PNG/WEBP).',
      );
    }

    const formData = new FormData();
    formData.append('action_note', input.actionNote.trim());
    for (const file of files) {
      formData.append('photos[]', file);
    }
    if (input.capturedLat !== null && input.capturedLat !== undefined && input.capturedLng !== null && input.capturedLng !== undefined) {
      formData.append('device_latitude', String(input.capturedLat));
      formData.append('device_longitude', String(input.capturedLng));
    }

    const res = await apiRequest<RawReportResource>(
      `/officer/tasks/${encodeURIComponent(input.reportId)}/evidence`,
      {
        method: 'POST',
        formData,
      },
    );
    const serverTime = syncServerTime(res.serverTime);
    const report = mapReport(res.data, serverTime);

    return {
      report,
      geotagWarning: Boolean(res.data.geotag?.geotag_warning ?? report.geotagWarning),
      distanceMeters: res.data.geotag?.geotag_distance_m ?? null,
    };
  },

  // =========================================================================
  // Fase 5 — M08 Inspectorate
  // =========================================================================
  async getInspektoratDashboard(): Promise<{
    reports: Report[];
    scorecards: OpdScorecardRow[];
    serverTime: string;
  }> {
    const [reportsRes, scorecardRes] = await Promise.all([
      apiRequest<RawReportResource[]>('/inspectorate/reports', {
        query: { tab: 'all', per_page: 50 },
      }),
      apiRequest<RawScorecardResponse>('/inspectorate/scorecard'),
    ]);

    const serverTime = syncServerTime(reportsRes.serverTime ?? scorecardRes.serverTime);
    const { scorecards } = mapScorecard(scorecardRes.data);
    return {
      reports: (reportsRes.data ?? []).map((item) => mapReport(item, serverTime)),
      scorecards,
      serverTime,
    };
  },

  async listInspectorateReports(filter: InspectorateReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const sortParam =
      filter.sort === 'oldest' ? 'oldest' : filter.sort === 'sla' ? 'sla' : 'latest';
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));

    const res = await apiRequest<RawReportResource[]>('/inspectorate/reports', {
      query: {
        tab: filter.tab ?? 'all',
        opd_unit_id: toOptionalPositiveInt(filter.opdUnitId) ?? undefined,
        category_id: toOptionalPositiveInt(filter.categoryId) ?? undefined,
        q: filter.q?.trim() || undefined,
        sort: sortParam,
        page: filter.page ?? 1,
        per_page: perPage,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const reports = (res.data ?? []).map((item) => mapReport(item, serverTime));

    return {
      reports,
      meta: res.meta ?? {
        currentPage: filter.page ?? 1,
        lastPage: 1,
        perPage,
        total: reports.length,
      },
      serverTime,
    };
  },

  async getInspectorateScorecard(params: ScorecardQueryParams = {}): Promise<{
    stats: GlobalStats;
    summary: InspectorateSummaryCounts;
    scorecards: OpdScorecardRow[];
    serverTime: string;
  }> {
    const res = await apiRequest<RawScorecardResponse>('/inspectorate/scorecard', {
      query: {
        month: params.month,
        year: params.year,
        sort: params.sort,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const { stats, scorecards } = mapScorecard(res.data);
    const s = res.data.summary;

    return {
      stats,
      summary: {
        totalReports: s.total_reports ?? s.valid_tickets + s.rejected_tickets,
        secretReports: s.secret_reports ?? 0,
        disputedReports: s.disputed_reports ?? s.disputed ?? 0,
        slaOverdueReports: s.sla_overdue_reports ?? 0,
        milestoneOverdueReports: s.milestone_overdue_reports ?? 0,
        avgComplianceScore: s.avg_compliance_score ?? null,
      },
      scorecards,
      serverTime,
    };
  },

  async inspektoratRuleDispute(input: {
    reportId: string;
    disputeId?: string;
    decision: 'REOPEN' | 'CLOSE_VALID';
    auditNotes: string;
    reopenHours?: 24 | 48 | 72;
  }): Promise<Report> {
    if (!input.disputeId) {
      throw new PastaraApiError(
        422,
        'DISPUTE_ID_REQUIRED',
        'ID sengketa aktif tidak ditemukan untuk tiket ini.',
      );
    }

    const decision = input.decision === 'REOPEN' ? 'REOPENED' : 'CLOSED';
    const body: Record<string, unknown> = {
      decision,
      audit_notes: input.auditNotes.trim(),
    };
    if (decision === 'REOPENED') {
      body.reopen_sla_hours = input.reopenHours ?? 48;
    }

    const res = await apiRequest<RawReportResource>(
      `/inspectorate/disputes/${encodeURIComponent(input.disputeId)}/resolve`,
      {
        method: 'POST',
        body,
      },
    );
    return mapReport(res.data, syncServerTime(res.serverTime));
  },

  // =========================================================================
  // Fase 5 — M11 Super Admin
  // =========================================================================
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
    const [usersRes, unitsRes, catsRes, locsRes, reportsRes, logsRes] = await Promise.all([
      apiRequest<RawUserResource[]>('/admin/users', { query: { per_page: 50 } }),
      apiRequest<RawOpdUnitResource[]>('/admin/opd-units'),
      apiRequest<RawCategoryResource[]>('/admin/categories'),
      apiRequest<RawAdminLocationDistrict[]>('/admin/locations'),
      apiRequest<RawReportResource[]>('/admin/reports', { query: { per_page: 50 } }),
      apiRequest<RawAuditItem[]>('/admin/audit-logs', { query: { per_page: 50 } }),
    ]);

    const serverTime = syncServerTime(
      reportsRes.serverTime ?? usersRes.serverTime ?? unitsRes.serverTime,
    );

    const districts: District[] = [];
    const villages: Village[] = [];
    for (const rawDist of locsRes.data ?? []) {
      districts.push(mapDistrict(rawDist));
      for (const rawVil of rawDist.villages ?? []) {
        villages.push(mapVillage(rawVil));
      }
    }

    return {
      users: (usersRes.data ?? []).map((u) => mapUser(u)),
      units: (unitsRes.data ?? []).map((u) => mapOpdUnit(u)),
      categories: (catsRes.data ?? []).map((c) => mapCategory(c)),
      districts,
      villages,
      reports: (reportsRes.data ?? []).map((r) => mapReport(r, serverTime)),
      auditLogs: (logsRes.data ?? []).map((l) => mapAuditLog(l)),
      serverTime,
    };
  },

  async listAdminReports(filter: AdminReportsFilter = {}): Promise<{
    reports: Report[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const sortParam =
      filter.sort === 'oldest' ? 'oldest' : filter.sort === 'sla' ? 'sla' : 'latest';
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 10));

    const res = await apiRequest<RawReportResource[]>('/admin/reports', {
      query: {
        q: filter.q?.trim() || undefined,
        status_group: filter.statusGroup ? filter.statusGroup.toLowerCase() : undefined,
        category_id: toOptionalPositiveInt(filter.categoryId) ?? undefined,
        opd_unit_id: toOptionalPositiveInt(filter.opdUnitId) ?? undefined,
        district_id: toOptionalPositiveInt(filter.districtId) ?? undefined,
        overdue_only: filter.overdueOnly ? 1 : undefined,
        sort: sortParam,
        page: filter.page ?? 1,
        per_page: perPage,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const reports = (res.data ?? []).map((item) => mapReport(item, serverTime));

    return {
      reports,
      meta: res.meta ?? {
        currentPage: filter.page ?? 1,
        lastPage: 1,
        perPage,
        total: reports.length,
      },
      serverTime,
    };
  },

  async listAdminUsers(filter: AdminUsersFilter = {}): Promise<{
    users: User[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 20));
    const res = await apiRequest<RawUserResource[]>('/admin/users', {
      query: {
        q: filter.q?.trim() || undefined,
        role: filter.role,
        opd_unit_id: toOptionalPositiveInt(filter.opdUnitId) ?? undefined,
        is_active:
          filter.isActive !== undefined ? (filter.isActive ? 'true' : 'false') : undefined,
        page: filter.page ?? 1,
        per_page: perPage,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const users = (res.data ?? []).map((item) => mapUser(item));

    return {
      users,
      meta: res.meta ?? {
        currentPage: filter.page ?? 1,
        lastPage: 1,
        perPage,
        total: users.length,
      },
      serverTime,
    };
  },

  async listAdminAuditLogs(filter: AdminAuditLogsFilter = {}): Promise<{
    auditLogs: AuditLog[];
    meta: PaginationMeta;
    serverTime: string;
  }> {
    const perPage = Math.max(5, Math.min(50, filter.perPage ?? 20));
    const res = await apiRequest<RawAuditItem[]>('/admin/audit-logs', {
      query: {
        q: filter.q?.trim() || undefined,
        actor_role: filter.actorRole,
        action_type: filter.actionType,
        page: filter.page ?? 1,
        per_page: perPage,
      },
    });
    const serverTime = syncServerTime(res.serverTime);
    const auditLogs = (res.data ?? []).map((item) => mapAuditLog(item));

    return {
      auditLogs,
      meta: res.meta ?? {
        currentPage: filter.page ?? 1,
        lastPage: 1,
        perPage,
        total: auditLogs.length,
      },
      serverTime,
    };
  },

  async superAdminListUnits(): Promise<OpdUnit[]> {
    const res = await apiRequest<RawOpdUnitResource[]>('/admin/opd-units');
    syncServerTime(res.serverTime);
    return (res.data ?? []).map((u) => mapOpdUnit(u));
  },

  async superAdminListCategories(): Promise<Category[]> {
    const res = await apiRequest<RawCategoryResource[]>('/admin/categories');
    syncServerTime(res.serverTime);
    return (res.data ?? []).map((c) => mapCategory(c));
  },

  async superAdminListLocations(): Promise<{
    locations: AdminLocationDistrict[];
    serverTime: string;
  }> {
    const res = await apiRequest<RawAdminLocationDistrict[]>('/admin/locations');
    const serverTime = syncServerTime(res.serverTime);
    return {
      locations: (res.data ?? []).map((item) => mapAdminLocationDistrict(item)),
      serverTime,
    };
  },

  async superAdminCreateDistrict(input: {
    name: string;
    code: string;
    opdUnitId?: string | null;
    lat?: number | null;
    lng?: number | null;
  }): Promise<District> {
    const body: Record<string, unknown> = {
      type: 'district',
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
      opd_unit_id: toOptionalPositiveInt(input.opdUnitId),
    };
    if (input.lat !== null && input.lat !== undefined && input.lng !== null && input.lng !== undefined) {
      body.latitude = input.lat;
      body.longitude = input.lng;
    }

    const res = await apiRequest<RawDistrictResource>('/admin/locations', {
      method: 'POST',
      body,
    });
    syncServerTime(res.serverTime);
    return mapDistrict(res.data);
  },

  async superAdminUpdateDistrict(input: {
    id: string;
    name: string;
    code: string;
    opdUnitId?: string | null;
    lat?: number | null;
    lng?: number | null;
  }): Promise<District> {
    const body: Record<string, unknown> = {
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
      opd_unit_id: toOptionalPositiveInt(input.opdUnitId),
    };
    if (input.lat !== null && input.lat !== undefined && input.lng !== null && input.lng !== undefined) {
      body.latitude = input.lat;
      body.longitude = input.lng;
    }

    const res = await apiRequest<RawDistrictResource>(
      `/admin/locations/district/${encodeURIComponent(input.id)}`,
      {
        method: 'PATCH',
        body,
      },
    );
    syncServerTime(res.serverTime);
    return mapDistrict(res.data);
  },

  async superAdminCreateVillage(input: {
    districtId: string;
    name: string;
    kind: 'DESA' | 'KELURAHAN';
  }): Promise<Village> {
    const res = await apiRequest<RawVillageResource>('/admin/locations', {
      method: 'POST',
      body: {
        type: 'village',
        district_id: Number(input.districtId),
        name: input.name.trim(),
        village_type: input.kind,
      },
    });
    syncServerTime(res.serverTime);
    return mapVillage(res.data);
  },

  async superAdminUpdateVillage(input: {
    id: string;
    districtId: string;
    name: string;
    kind: 'DESA' | 'KELURAHAN';
  }): Promise<Village> {
    const res = await apiRequest<RawVillageResource>(
      `/admin/locations/village/${encodeURIComponent(input.id)}`,
      {
        method: 'PATCH',
        body: {
          district_id: Number(input.districtId),
          name: input.name.trim(),
          village_type: input.kind,
        },
      },
    );
    syncServerTime(res.serverTime);
    return mapVillage(res.data);
  },

  async superAdminCreateUser(input: {
    name: string;
    email: string;
    phone?: string | null;
    password?: string;
    role: 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT';
    opdUnitId: string | null;
  }): Promise<{ user: User; tempPassword: string }> {
    const tempPassword = input.password?.trim() || generateCompliantTempPassword();
    const trimmedPhone = input.phone?.trim();
    const res = await apiRequest<RawUserResource>('/admin/users', {
      method: 'POST',
      body: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        phone: trimmedPhone ? trimmedPhone : null,
        password: tempPassword,
        role: input.role,
        opd_unit_id:
          input.role === 'INSPEKTORAT' ? null : toOptionalPositiveInt(input.opdUnitId),
      },
    });
    syncServerTime(res.serverTime);
    return {
      user: mapUser(res.data),
      tempPassword,
    };
  },

  async superAdminUpdateUser(input: {
    userId: string;
    name: string;
    phone?: string | null;
    role: 'WARGA' | 'ADMIN_UNIT' | 'PETUGAS' | 'INSPEKTORAT';
    opdUnitId: string | null;
  }): Promise<User> {
    const body: Record<string, unknown> = {
      name: input.name.trim(),
    };
    if (input.phone !== undefined) {
      const trimmedPhone = input.phone?.trim();
      body.phone = trimmedPhone ? trimmedPhone : null;
    }
    if (input.role === 'ADMIN_UNIT' || input.role === 'PETUGAS') {
      const parsedUnitId = toOptionalPositiveInt(input.opdUnitId);
      if (parsedUnitId !== null) {
        body.opd_unit_id = parsedUnitId;
      }
    }

    const res = await apiRequest<RawUserResource>(
      `/admin/users/${encodeURIComponent(input.userId)}`,
      {
        method: 'PATCH',
        body,
      },
    );
    syncServerTime(res.serverTime);
    return mapUser(res.data);
  },

  async superAdminResetPassword(userId: string): Promise<{ user: User; tempPassword: string }> {
    const tempPassword = generateCompliantTempPassword();
    const res = await apiRequest<RawUserResource>(
      `/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        body: {
          password: tempPassword,
        },
      },
    );
    syncServerTime(res.serverTime);
    return {
      user: mapUser(res.data),
      tempPassword,
    };
  },

  async superAdminToggleUserActive(userId: string, nextIsActive?: boolean): Promise<User> {
    if (nextIsActive === undefined) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Status aktif pengguna tujuan wajib ditentukan.',
      );
    }

    const res = await apiRequest<RawUserResource>(
      `/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        body: {
          is_active: nextIsActive,
        },
      },
    );
    syncServerTime(res.serverTime);
    return mapUser(res.data);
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
    const parsedUnitId = toOptionalPositiveInt(input.defaultUnitId);
    const res = await apiRequest<RawCategoryResource>('/admin/categories', {
      method: 'POST',
      body: {
        name: input.name.trim(),
        short_name: input.shortName.trim() || null,
        description: input.description.trim() || null,
        default_opd_unit_id: parsedUnitId,
        route_by_district: parsedUnitId === null,
        default_sla_hours: input.slaHours,
        issue_type: input.issueType,
        duplicate_radius_m: input.duplicateRadiusMeters,
        geotag_tolerance_m: input.geotagToleranceMeters,
        recommend_secret: input.recommendSecret,
      },
    });
    syncServerTime(res.serverTime);
    return mapCategory(res.data);
  },

  async superAdminUpdateCategory(input: {
    id: string;
    defaultUnitId: string;
    slaHours: 24 | 48 | 72;
    duplicateRadiusMeters: number;
    geotagToleranceMeters: number;
    recommendSecret: boolean;
  }): Promise<Category> {
    const body: Record<string, unknown> = {
      default_sla_hours: input.slaHours,
      duplicate_radius_m: input.duplicateRadiusMeters,
      geotag_tolerance_m: input.geotagToleranceMeters,
      recommend_secret: input.recommendSecret,
    };
    const parsedUnitId = toOptionalPositiveInt(input.defaultUnitId);
    if (parsedUnitId !== null) {
      body.default_opd_unit_id = parsedUnitId;
    }

    const res = await apiRequest<RawCategoryResource>(
      `/admin/categories/${encodeURIComponent(input.id)}`,
      {
        method: 'PATCH',
        body,
      },
    );
    syncServerTime(res.serverTime);
    return mapCategory(res.data);
  },

  async superAdminCreateUnit(input: {
    name: string;
    code: string;
    level: OpdUnit['level'];
  }): Promise<OpdUnit> {
    const res = await apiRequest<RawOpdUnitResource>('/admin/opd-units', {
      method: 'POST',
      body: {
        name: input.name.trim(),
        code: input.code.trim().toUpperCase(),
        level: input.level,
      },
    });
    syncServerTime(res.serverTime);
    return mapOpdUnit(res.data);
  },

  async superAdminUpdateUnit(input: {
    id: string;
    name: string;
    code: string;
    level: OpdUnit['level'];
  }): Promise<OpdUnit> {
    const res = await apiRequest<RawOpdUnitResource>(
      `/admin/opd-units/${encodeURIComponent(input.id)}`,
      {
        method: 'PATCH',
        body: {
          name: input.name.trim(),
        },
      },
    );
    syncServerTime(res.serverTime);
    return mapOpdUnit(res.data);
  },

  async superAdminToggleUnitActive(unitId: string, nextIsActive?: boolean): Promise<OpdUnit> {
    if (nextIsActive === undefined) {
      throw new PastaraApiError(
        422,
        'VALIDATION_ERROR',
        'Status aktif unit tujuan wajib ditentukan.',
      );
    }

    const res = await apiRequest<RawOpdUnitResource>(
      `/admin/opd-units/${encodeURIComponent(unitId)}`,
      {
        method: 'PATCH',
        body: {
          is_active: nextIsActive,
        },
      },
    );
    syncServerTime(res.serverTime);
    return mapOpdUnit(res.data);
  },

  async superAdminDeleteUnit(unitId: string): Promise<{ id: string; deleted: boolean }> {
    const res = await apiRequest<{ id: number | string; deleted: boolean }>(
      `/admin/opd-units/${encodeURIComponent(unitId)}`,
      {
        method: 'DELETE',
      },
    );
    syncServerTime(res.serverTime);
    return {
      id: String(res.data.id),
      deleted: Boolean(res.data.deleted),
    };
  },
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
