import {
  apiRequest,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '@/services/httpClient';
import {
  mapNotification,
  mapUser,
  type RawNotificationResource,
  type RawUserResource,
} from '@/services/mappers';
import type { mockPastaraService } from '@/services/mockPastaraService';
import { PastaraApiError, type AppNotification, type User } from '@/types/pastara';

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
  // Fase 2 — M02 Public Portal & Master Data
  // =========================================================================
  getMasterData: () => notImplementedYet('getMasterData'),
  getPublicPortalData: () => notImplementedYet('getPublicPortalData'),
  getReportDetail: () => notImplementedYet('getReportDetail'),
  trackTicket: () => notImplementedYet('trackTicket'),

  // =========================================================================
  // Fase 3 — M03 & M06 Citizen Reporting, Escrow Sign-Off & Rating
  // =========================================================================
  checkNearbyDuplicates: () => notImplementedYet('checkNearbyDuplicates'),
  createReport: () => notImplementedYet('createReport'),
  upvoteReport: () => notImplementedYet('upvoteReport'),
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
