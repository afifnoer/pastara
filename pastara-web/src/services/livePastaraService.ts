import { PastaraApiError } from '@/types/pastara';
import type { mockPastaraService } from '@/services/mockPastaraService';

export type PastaraServiceContract = typeof mockPastaraService;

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
  getServerTime: () => new Date().toISOString(),

  // Fase 1 — M01 Auth & Profile
  getSessionUser: () => notImplementedYet('getSessionUser'),
  login: () => notImplementedYet('login'),
  registerWarga: () => notImplementedYet('registerWarga'),
  logout: () => notImplementedYet('logout'),
  updateProfile: () => notImplementedYet('updateProfile'),
  changePassword: () => notImplementedYet('changePassword'),

  // Fase 2 — M02 Public Portal & Master Data
  getMasterData: () => notImplementedYet('getMasterData'),
  getPublicPortalData: () => notImplementedYet('getPublicPortalData'),
  getReportDetail: () => notImplementedYet('getReportDetail'),
  trackTicket: () => notImplementedYet('trackTicket'),

  // Fase 3 — M03 & M06 Citizen Reporting, Escrow Sign-Off & Rating
  checkNearbyDuplicates: () => notImplementedYet('checkNearbyDuplicates'),
  createReport: () => notImplementedYet('createReport'),
  upvoteReport: () => notImplementedYet('upvoteReport'),
  toggleWatchReport: () => notImplementedYet('toggleWatchReport'),
  getWargaDashboard: () => notImplementedYet('getWargaDashboard'),
  submitCitizenSignOff: () => notImplementedYet('submitCitizenSignOff'),
  submitMicroRating: () => notImplementedYet('submitMicroRating'),

  // Fase 4 — M04 Admin Unit
  getAdminUnitWorkspace: () => notImplementedYet('getAdminUnitWorkspace'),
  adminAssignTrack1: () => notImplementedYet('adminAssignTrack1'),
  adminScheduleApbd: () => notImplementedYet('adminScheduleApbd'),
  adminUpdateMilestone: () => notImplementedYet('adminUpdateMilestone'),
  adminStartApbdExecution: () => notImplementedYet('adminStartApbdExecution'),
  adminReroute: () => notImplementedYet('adminReroute'),
  adminReject: () => notImplementedYet('adminReject'),
  adminChangeOfficer: () => notImplementedYet('adminChangeOfficer'),

  // Fase 4 — M05 Field Officer
  getPetugasTasks: () => notImplementedYet('getPetugasTasks'),
  petugasAddProgress: () => notImplementedYet('petugasAddProgress'),
  petugasUploadAfterEvidence: () => notImplementedYet('petugasUploadAfterEvidence'),

  // Fase 5 — M08 Inspectorate
  getInspektoratDashboard: () => notImplementedYet('getInspektoratDashboard'),
  inspektoratRuleDispute: () => notImplementedYet('inspektoratRuleDispute'),

  // Fase 5 — M11 Super Admin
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

  // Fase 1 — M10 Notifications
  getNotifications: () => notImplementedYet('getNotifications'),
  markNotificationRead: () => notImplementedYet('markNotificationRead'),
  markAllNotificationsRead: () => notImplementedYet('markAllNotificationsRead'),
};
