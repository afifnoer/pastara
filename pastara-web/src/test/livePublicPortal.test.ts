import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateSla } from '@/lib/sla';
import { clearAuthToken, setApiModeOverride, setAuthToken } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Fase 2 — Live M02 Public Portal, Map, Scorecard, Track & Upvote', () => {
  beforeEach(() => {
    clearAuthToken();
    setApiModeOverride('live');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthToken();
    setApiModeOverride(null);
  });

  it('loads and maps master reference data from GET /public/reference-data', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        server_time: '2026-12-09T10:00:00Z',
        data: {
          opd_units: [
            { id: 1, code: 'DPUPR', name: 'Dinas PUPR', level: 'OPD', is_active: true },
          ],
          categories: [
            {
              id: 2,
              code: 'CAT-02',
              name: 'Lampu Jalan, Rambu & Lalu Lintas',
              short_name: 'Lampu & Lalu Lintas',
              description: 'Lampu PJU padam',
              default_opd_unit_id: 2,
              default_sla_hours: 24,
              issue_type: 'POINT',
              duplicate_radius_m: 200,
              geotag_tolerance_m: 100,
              recommend_secret: false,
            },
          ],
          districts: [
            {
              id: 22,
              code: '33.01.22',
              name: 'Cilacap Tengah',
              latitude: -7.7165,
              longitude: 109.0154,
            },
          ],
          villages: [
            {
              id: 45,
              district_id: 22,
              opd_unit_id: null,
              name: 'Sidanegara',
              type: 'KELURAHAN',
            },
          ],
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.getMasterData();

    expect(res.units[0]).toMatchObject({ id: '1', code: 'DPUPR', level: 'OPD' });
    expect(res.categories[0]).toMatchObject({
      id: '2',
      shortName: 'Lampu & Lalu Lintas',
      slaHours: 24,
      defaultUnitId: '2',
    });
    expect(res.districts[0]).toMatchObject({
      id: '22',
      code: '33.01.22',
      name: 'Cilacap Tengah',
      lat: -7.7165,
      lng: 109.0154,
    });
    expect(res.villages[0]).toMatchObject({
      id: '45',
      districtId: '22',
      name: 'Sidanegara',
      kind: 'KELURAHAN',
    });
    expect(res.serverTime).toBe('2026-12-09T10:00:00Z');
  });

  it('fetches homepage data in parallel and deduplicates hero Before-After + recent reports', async () => {
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.includes('/public/scorecard')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T10:05:00Z',
            data: {
              summary: {
                valid_tickets: 18,
                rejected_tickets: 2,
                budget_scheduled_apbd: 3,
                verified_closed_physical: 6,
                closed_by_audit: 1,
                pending_verification: 2,
                in_progress: 4,
                pending_sign_off: 1,
                disputed: 1,
                avg_compliance_score: 84.4,
              },
              opd_scorecard: [
                {
                  opd_unit_id: 2,
                  code: 'DISHUB',
                  name: 'Dinas Perhubungan',
                  level: 'OPD',
                  valid_tickets_count: 5,
                  rejected_count: 0,
                  budget_scheduled_count: 0,
                  physical_closed_count: 3,
                  closed_by_audit_count: 0,
                  active_count: 2,
                  disputed_count: 0,
                  overdue_count: 0,
                  reopened_count: 0,
                  sla_compliance_rate: 100,
                  physical_resolution_rate: 60,
                  dispute_rate: 0,
                  quality_index: 4.8,
                  compliance_score: 88,
                },
              ],
            },
          }),
        );
      }

      if (input.includes('has_after_photo=1')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T10:05:00Z',
            data: [
              {
                id: 3,
                ticket_code: 'PST-ESCROW01',
                title: 'Lampu PJU Padam',
                status: 'PENDING_CITIZEN_SIGN_OFF',
                current_cycle: 1,
                upvote_count: 8,
                before_photo_url: '/storage/reports/before.webp',
                after_photo_url: '/storage/reports/after.webp',
                has_before_after_photos: true,
                location: { latitude: -7.7188, longitude: 109.0154, district: { id: 22, name: 'Cilacap Tengah' } },
                created_at: '2026-12-09T02:00:00Z',
              },
            ],
          }),
        );
      }

      return Promise.resolve(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T10:05:00Z',
          data: [
            {
              id: 3,
              ticket_code: 'PST-ESCROW01',
              title: 'Lampu PJU Padam',
              status: 'PENDING_CITIZEN_SIGN_OFF',
              current_cycle: 1,
              upvote_count: 8,
              before_photo_url: '/storage/reports/before.webp',
              after_photo_url: '/storage/reports/after.webp',
              has_before_after_photos: true,
              created_at: '2026-12-09T02:00:00Z',
            },
            {
              id: 1,
              ticket_code: 'PST-SADA2027',
              title: 'Jalan Sadabumi',
              status: 'BUDGET_SCHEDULED',
              upvote_count: 12,
              before_photo_url: '/storage/reports/sada.webp',
              created_at: '2026-12-01T02:00:00Z',
            },
          ],
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.getPublicPortalData();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(res.stats.avgComplianceScore).toBe(84.4);
    expect(res.stats.verifiedPhysical).toBe(6);
    expect(res.stats.budgetScheduled).toBe(3);
    expect(res.reports).toHaveLength(2);
    expect(res.reports[0].ticketCode).toBe('PST-ESCROW01');
    expect(res.reports[0].photos.map((p) => p.type)).toEqual(['BEFORE', 'AFTER']);
  });

  it('browses public reports with server-side filters, sort mapping, and PaginationMeta', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        server_time: '2026-12-09T10:10:00Z',
        data: [
          {
            id: 5,
            ticket_code: 'PST-DUPL0001',
            title: 'Tumpukan Sampah Jeruklegi',
            status: 'IN_PROGRESS',
            upvote_count: 14,
            has_upvoted: true,
            is_own_report: false,
            before_photo_url: '/storage/reports/sampah.webp',
            category: { id: 3, code: 'CAT-03', name: 'Sampah & Pohon', issue_type: 'POINT' },
            opd_unit: { id: 3, code: 'DLH', name: 'Dinas Lingkungan Hidup', level: 'OPD' },
            location: {
              latitude: -7.635,
              longitude: 109.018,
              district: { id: 8, name: 'Jeruklegi' },
              address_detail: 'Bahu Jalan Raya Jeruklegi',
            },
            sla: {
              sla_deadline_at: '2026-12-09T20:10:00Z',
              sla_zone: 'YELLOW',
              sla_remaining_seconds: 36000,
              is_sla_overdue: false,
              is_milestone_overdue: false,
              is_late: false,
            },
            created_at: '2026-12-08T00:00:00Z',
          },
        ],
        meta: {
          current_page: 2,
          last_page: 3,
          per_page: 20,
          total: 42,
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.browsePublicReports({
      q: 'jeruklegi',
      categoryId: '3',
      status: 'IN_PROGRESS',
      districtId: '8',
      overdueOnly: true,
      sortBy: 'upvotes',
      page: 2,
      perPage: 20,
    });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain('/public/reports?');
    expect(url).toContain('q=jeruklegi');
    expect(url).toContain('category_id=3');
    expect(url).toContain('status=IN_PROGRESS');
    expect(url).toContain('district_id=8');
    expect(url).toContain('overdue_only=1');
    expect(url).toContain('sort=upvotes');
    expect(url).toContain('page=2');
    expect(url).toContain('per_page=20');

    expect(res.meta).toEqual({ currentPage: 2, lastPage: 3, perPage: 20, total: 42 });
    expect(res.reports[0]).toMatchObject({
      id: '5',
      ticketCode: 'PST-DUPL0001',
      hasUpvoted: true,
      isOwnReport: false,
      slaZone: 'YELLOW',
    });

    const slaSummary = evaluateSla(res.reports[0], new Date(res.serverTime).getTime());
    expect(slaSummary.zone).toBe('YELLOW');
    expect(slaSummary.shortCountdown).toContain('Sisa');
  });

  it('loads public map markers and synthesizes active SLA countdown deadline', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        server_time: '2026-12-09T10:00:00Z',
        data: [
          {
            id: 9,
            ticket_code: 'PST-MAP001',
            title: 'Drainase Tersumbat',
            status: 'IN_PROGRESS',
            latitude: -7.72,
            longitude: 109.02,
            address_detail: 'Jl. S. Parman',
            thumbnail_url: '/storage/reports/thumb.webp',
            upvote_count: 5,
            has_upvoted: false,
            is_own_report: false,
            sla_zone: 'GREEN',
            sla_remaining_seconds: 14400,
            is_sla_overdue: false,
            is_milestone_overdue: false,
            district: { id: 21, name: 'Cilacap Selatan' },
            opd_unit: { id: 1, code: 'DPUPR', name: 'DPUPR' },
            created_at: '2026-12-09T06:00:00Z',
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.getPublicMapMarkers({ districtId: '21' });
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain('/public/map-markers?district_id=21');
    expect(res.reports[0].slaDeadlineAt).toBe('2026-12-09T14:00:00.000Z');
    const sla = evaluateSla(res.reports[0], new Date('2026-12-09T10:00:00Z').getTime());
    expect(sla.zone).toBe('GREEN');
    expect(sla.remainingSeconds).toBe(14400);
  });

  it('fetches period-filtered scorecard with server-aggregated breakdown counts', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        server_time: '2026-12-09T10:15:00Z',
        data: {
          period: { month: 12, year: 2026, timezone: 'Asia/Jakarta' },
          summary: {
            valid_tickets: 10,
            rejected_tickets: 1,
            budget_scheduled_apbd: 2,
            verified_closed_physical: 4,
            closed_by_audit: 1,
            pending_verification: 1,
            in_progress: 1,
            pending_sign_off: 1,
            disputed: 0,
            avg_compliance_score: 91.5,
          },
          opd_scorecard: [
            {
              opd_unit_id: 1,
              code: 'DPUPR',
              name: 'Dinas Pekerjaan Umum dan Penataan Ruang',
              level: 'OPD',
              valid_tickets_count: 10,
              rejected_count: 1,
              budget_scheduled_count: 2,
              physical_closed_count: 4,
              closed_by_audit_count: 1,
              active_count: 3,
              disputed_count: 0,
              overdue_count: 0,
              reopened_count: 0,
              sla_compliance_rate: 95,
              physical_resolution_rate: 40,
              dispute_rate: 0,
              quality_index: 4.5,
              compliance_score: 91.5,
            },
          ],
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.getPublicScorecard({
      month: 12,
      year: 2026,
      sort: 'compliance_desc',
    });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain('/public/scorecard?');
    expect(url).toContain('month=12');
    expect(url).toContain('year=2026');
    expect(url).toContain('sort=compliance_desc');
    expect(res.stats.avgComplianceScore).toBe(91.5);
    expect(res.scorecards[0]).toMatchObject({
      unitId: '1',
      verifiedPhysicalCount: 4,
      closedByAuditCount: 1,
      activeCount: 3,
      disputedCount: 0,
    });
  });

  it('tracks secret tickets through prompt -> token unlock and maps audit_timeline', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T10:20:00Z',
          data: {
            requires_secret_token: true,
            ticket_code: 'PST-PURW2027',
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T10:20:05Z',
          data: {
            requires_secret_token: false,
            ticket_code: 'PST-PURW2027',
            report: {
              id: 2,
              ticket_code: 'PST-PURW2027',
              title: 'Aduan Keamanan Siswa',
              status: 'PENDING_CITIZEN_SIGN_OFF',
              is_secret: true,
              permissions: { can_upvote: false, can_sign_off: true, can_rate: false },
              audit_timeline: [
                {
                  id: 101,
                  actor_role: 'ADMIN_UNIT',
                  actor_label: 'Admin Unit · Disdikbud',
                  action_type: 'ASSIGNED',
                  from_status: 'ROUTED_TO_UNIT',
                  to_status: 'IN_PROGRESS',
                  note: 'Ditugaskan segera',
                  created_at: '2026-12-08T10:00:00Z',
                },
              ],
            },
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const step1 = await pastaraService.trackTicket('pst-purw2027');
    expect(step1).toEqual({ requiresToken: true, ticketCode: 'PST-PURW2027' });

    const step2 = await pastaraService.trackTicket('pst-purw2027', 'tkn-demo-2027');
    expect(step2.requiresToken).toBe(false);
    if (!step2.requiresToken) {
      expect(step2.report.ticketCode).toBe('PST-PURW2027');
      expect(step2.canSignOffByToken).toBe(true);
      expect(step2.auditLogs[0]).toMatchObject({
        actorLabel: 'Admin Unit · Disdikbud',
        actionType: 'ASSIGNED',
      });
    }
  });

  it('routes getReportDetail to /public/reports for guests and /reports for authenticated users, and upvotes via POST', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T10:25:00Z',
          data: { id: 3, ticket_code: 'PST-ESCROW01', title: 'Lampu PJU', status: 'PENDING_CITIZEN_SIGN_OFF' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T10:25:05Z',
          data: { id: 3, ticket_code: 'PST-ESCROW01', title: 'Lampu PJU', status: 'PENDING_CITIZEN_SIGN_OFF' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T10:25:10Z',
          data: { report_id: 5, ticket_code: 'PST-DUPL0001', upvote_count: 15, is_watching: true },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await pastaraService.getReportDetail('pst-escrow01');
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      'http://localhost:8000/api/v1/public/reports/PST-ESCROW01',
    );

    setAuthToken('9|warga_tok');
    await pastaraService.getReportDetail('pst-escrow01');
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe(
      'http://localhost:8000/api/v1/reports/PST-ESCROW01',
    );

    const up = await pastaraService.upvoteReport('5');
    expect(up).toEqual({
      reportId: '5',
      ticketCode: 'PST-DUPL0001',
      upvoteCount: 15,
      isWatching: true,
    });
  });
});
