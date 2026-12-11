import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthToken,
  setApiModeOverride,
  setAuthToken,
} from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const sampleAuditReport = {
  id: 88,
  ticket_code: 'PST-DISP2027',
  title: 'Drainase Sidareja masih tersumbat setelah klaim selesai',
  description_sanitized: 'Air masih menggenang di depan pasar Sidareja.',
  status: 'DISPUTED',
  resolution_track: 'OPERATIONAL',
  current_cycle: 1,
  is_secret: false,
  upvote_count: 5,
  category: { id: 2, code: 'CAT-02', name: 'Drainase', short_name: 'Drainase', issue_type: 'POINT' },
  opd_unit: { id: 1, code: 'DPUPR', name: 'Dinas PUPR Kab. Cilacap', level: 'OPD' },
  location: {
    latitude: -7.485,
    longitude: 108.795,
    district: { id: 14, name: 'Sidareja' },
    village: { id: 21, name: 'Sidareja', type: 'DESA' },
    address_detail: 'Jl. Jenderal Sudirman Sidareja',
  },
  reporter: { id: 10, name: 'Budi Warga' },
  assigned_officer: { id: 4, name: 'Petugas Teknis DPUPR' },
  sla: {
    sla_hours_snapshot: 48,
    sla_zone: 'PAUSED',
    is_sla_overdue: false,
    is_milestone_overdue: false,
    is_late: false,
  },
  geotag: { geotag_warning: true, geotag_distance_m: 340, geotag_tolerance_snapshot_m: 150 },
  photos_by_cycle: [
    {
      cycle: 1,
      before: [{ id: 101, sequence: 1, url: '/storage/reports/before.webp' }],
      after: [{ id: 102, sequence: 1, url: '/storage/reports/after.webp', distance_from_report_m: 340, has_geotag_warning: true }],
      dispute: [{ id: 103, sequence: 1, url: '/storage/reports/dispute.webp' }],
    },
  ],
  disputes: [
    {
      id: 77,
      cycle: 1,
      citizen_reason: 'Genangan air masih setinggi 20 cm dan gorong-gorong belum dibersihkan.',
      status: 'PENDING',
      audit_notes: null,
      reopen_sla_hours: null,
      resolved_at: null,
      created_at: '2026-12-09T09:00:00Z',
    },
  ],
  created_at: '2026-12-08T08:00:00Z',
  updated_at: '2026-12-09T09:00:00Z',
};

describe('Fase 5 — Live M08 Inspektorat & M11 Super Admin Integration', () => {
  beforeEach(() => {
    setApiModeOverride('live');
    setAuthToken('99|fase5-token');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthToken();
    setApiModeOverride(null);
  });

  it('fetches inspectorate reports, internal scorecard summary, and resolves dispute by disputeId', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/inspectorate/reports')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:00:00Z',
            data: [sampleAuditReport],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
          }),
        );
      }
      if (url.includes('/inspectorate/scorecard')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:00:00Z',
            data: {
              summary: {
                total_reports: 52,
                secret_reports: 3,
                valid_tickets: 48,
                rejected_tickets: 4,
                budget_scheduled_apbd: 5,
                verified_closed_physical: 20,
                closed_by_audit: 2,
                disputed_reports: 1,
                sla_overdue_reports: 4,
                milestone_overdue_reports: 1,
                avg_compliance_score: 74.5,
              },
              opd_scorecard: [
                {
                  opd_unit_id: 1,
                  code: 'DPUPR',
                  name: 'Dinas PUPR Kab. Cilacap',
                  level: 'OPD',
                  valid_tickets_count: 18,
                  rejected_count: 1,
                  budget_scheduled_count: 3,
                  physical_closed_count: 10,
                  closed_by_audit_count: 1,
                  active_count: 4,
                  disputed_count: 1,
                  overdue_count: 2,
                  reopened_count: 1,
                  secret_count: 2,
                  sla_compliance_rate: 80,
                  physical_resolution_rate: 71.4,
                  dispute_rate: 9.1,
                  quality_index: 78,
                  compliance_score: 76.2,
                },
              ],
            },
          }),
        );
      }
      if (url.includes('/inspectorate/disputes/77/resolve') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({
          decision: 'REOPENED',
          audit_notes: 'Hasil pemeriksaan 3 foto membuktikan saluran masih tersumbat parah.',
          reopen_sla_hours: 48,
        });
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:05:00Z',
            data: {
              ...sampleAuditReport,
              status: 'REOPENED_BY_AUDIT',
              current_cycle: 2,
              sla: { ...sampleAuditReport.sla, is_late: true },
            },
          }),
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const listRes = await pastaraService.listInspectorateReports({ tab: 'disputed', page: 1, perPage: 10 });
    expect(listRes.reports).toHaveLength(1);
    expect(listRes.reports[0].disputes[0].id).toBe('77');
    expect(listRes.reports[0].photos).toHaveLength(3);

    const scRes = await pastaraService.getInspectorateScorecard({ sort: 'compliance_asc' });
    expect(scRes.summary.disputedReports).toBe(1);
    expect(scRes.summary.slaOverdueReports).toBe(4);
    expect(scRes.summary.secretReports).toBe(3);
    expect(scRes.scorecards[0].secretCount).toBe(2);

    const ruled = await pastaraService.inspektoratRuleDispute({
      reportId: '88',
      disputeId: '77',
      decision: 'REOPEN',
      auditNotes: 'Hasil pemeriksaan 3 foto membuktikan saluran masih tersumbat parah.',
      reopenHours: 48,
    });
    expect(ruled.status).toBe('REOPENED_BY_AUDIT');
    expect(ruled.isLate).toBe(true);
  });

  it('wires Super Admin users (create, immutable-role patch, password reset, toggle active) and reports', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/admin/reports')) {
        expect(url).toContain('status_group=IN_PROGRESS');
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:00:00Z',
            data: [sampleAuditReport],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
          }),
        );
      }
      if (url.endsWith('/admin/users') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.role).toBe('PETUGAS');
        expect(body.opd_unit_id).toBe(2);
        expect(String(body.password).length).toBeGreaterThanOrEqual(8);
        return Promise.resolve(
          jsonResponse(
            {
              success: true,
              server_time: '2026-12-09T13:01:00Z',
              data: {
                id: 55,
                name: body.name,
                email: body.email,
                role: body.role,
                opd_unit_id: body.opd_unit_id,
                is_active: true,
              },
            },
            201,
          ),
        );
      }
      if (url.endsWith('/admin/users/55') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        expect(body.role).toBeUndefined();
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:02:00Z',
            data: {
              id: 55,
              name: body.name ?? 'Petugas Baru',
              email: 'petugas.baru@pastara.id',
              role: 'PETUGAS',
              opd_unit_id: body.opd_unit_id ?? 2,
              is_active: body.is_active ?? true,
            },
          }),
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const reportsRes = await pastaraService.listAdminReports({ statusGroup: 'IN_PROGRESS' });
    expect(reportsRes.meta.total).toBe(1);

    const created = await pastaraService.superAdminCreateUser({
      name: 'Petugas Baru',
      email: 'petugas.baru@pastara.id',
      role: 'PETUGAS',
      opdUnitId: '2',
    });
    expect(created.user.id).toBe('55');
    expect(created.tempPassword.length).toBeGreaterThanOrEqual(8);

    const updated = await pastaraService.superAdminUpdateUser({
      userId: '55',
      name: 'Petugas Baru Revisi',
      role: 'PETUGAS',
      opdUnitId: '3',
    });
    expect(updated.name).toBe('Petugas Baru Revisi');
    expect(updated.opdUnitId).toBe('3');

    const reset = await pastaraService.superAdminResetPassword('55');
    expect(reset.tempPassword.length).toBeGreaterThanOrEqual(8);

    const toggled = await pastaraService.superAdminToggleUserActive('55', false);
    expect(toggled.isActive).toBe(false);
  });

  it('wires Super Admin OPD units, categories, locations CRUD, and audit logs search', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/admin/opd-units/4') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({ name: 'Dinas Lingkungan Hidup Baru' });
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:10:00Z',
            data: { id: 4, code: 'DLH', name: body.name, level: 'OPD', is_active: true },
          }),
        );
      }
      if (url.endsWith('/admin/categories') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.default_opd_unit_id).toBe(4);
        expect(body.default_sla_hours).toBe(24);
        return Promise.resolve(
          jsonResponse(
            {
              success: true,
              server_time: '2026-12-09T13:11:00Z',
              data: {
                id: 12,
                code: 'CAT-08',
                name: body.name,
                short_name: body.short_name,
                description: body.description,
                default_opd_unit_id: 4,
                default_sla_hours: 24,
                issue_type: 'POINT',
                duplicate_radius_m: 100,
                geotag_tolerance_m: 150,
                recommend_secret: false,
              },
            },
            201,
          ),
        );
      }
      if (url.endsWith('/admin/locations') && (!init?.method || init.method === 'GET')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:12:00Z',
            data: [
              {
                id: 1,
                code: '330101',
                name: 'Cilacap Selatan',
                latitude: -7.73,
                longitude: 109.01,
                villages: [
                  {
                    id: 10,
                    district_id: 1,
                    opd_unit_id: 6,
                    opd_unit: { id: 6, code: 'KEL-SDN', name: 'Kelurahan Sidanegara', level: 'KELURAHAN' },
                    name: 'Tambakreja',
                    village_type: 'KELURAHAN',
                  },
                ],
              },
            ],
          }),
        );
      }
      if (url.endsWith('/admin/locations') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({
          type: 'village',
          district_id: 1,
          name: 'Sidakaya',
          village_type: 'KELURAHAN',
          opd_unit_id: 6,
        });
        return Promise.resolve(
          jsonResponse(
            {
              success: true,
              server_time: '2026-12-09T13:13:00Z',
              data: {
                type: 'village',
                id: 99,
                district_id: 1,
                opd_unit_id: 6,
                name: 'Sidakaya',
                village_type: 'KELURAHAN',
              },
            },
            201,
          ),
        );
      }
      if (url.includes('/admin/audit-logs')) {
        expect(url).toContain('q=PST-DISP2027');
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:14:00Z',
            data: [
              {
                id: 501,
                report_id: 88,
                report: { id: 88, ticket_code: 'PST-DISP2027' },
                actor_user_id: 2,
                actor: { id: 2, name: 'Super Admin', role: 'SUPER_ADMIN' },
                actor_role: 'SUPER_ADMIN',
                actor_unit_name: null,
                action_type: 'UNIT_UPDATED',
                note: 'Wilayah KELURAHAN Sidakaya ditambahkan.',
                created_at: '2026-12-09T13:13:00Z',
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
          }),
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const updatedUnit = await pastaraService.superAdminUpdateUnit({
      id: '4',
      name: 'Dinas Lingkungan Hidup Baru',
      code: 'IGNORED',
      level: 'OPD',
    });
    expect(updatedUnit.name).toBe('Dinas Lingkungan Hidup Baru');

    const createdCat = await pastaraService.superAdminCreateCategory({
      name: 'Kebersihan Taman',
      shortName: 'Taman',
      description: 'Taman kota rusak',
      defaultUnitId: '4',
      slaHours: 24,
      issueType: 'POINT',
      duplicateRadiusMeters: 100,
      geotagToleranceMeters: 150,
      recommendSecret: false,
    });
    expect(createdCat.code).toBe('CAT-08');

    const locs = await pastaraService.superAdminListLocations();
    expect(locs.locations[0].villages[0].opdUnitName).toBe('Kelurahan Sidanegara');

    const createdVil = await pastaraService.superAdminCreateVillage({
      districtId: '1',
      name: 'Sidakaya',
      kind: 'KELURAHAN',
      opdUnitId: '6',
    });
    expect(createdVil.id).toBe('99');
    expect(createdVil.kind).toBe('KELURAHAN');

    const logs = await pastaraService.listAdminAuditLogs({ q: 'PST-DISP2027' });
    expect(logs.auditLogs[0].ticketCode).toBe('PST-DISP2027');
    expect(logs.auditLogs[0].actorLabel).toContain('Super Admin');
  });
});
