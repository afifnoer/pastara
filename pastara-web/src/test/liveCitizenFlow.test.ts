import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuthToken, setApiModeOverride, setAuthToken } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Fase 3 — Live M03 Citizen Reporting, Dashboard Overview, & M06 Sign-Off/Rating', () => {
  beforeEach(() => {
    clearAuthToken();
    setApiModeOverride('live');
    setAuthToken('10|warga_live_token');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthToken();
    setApiModeOverride(null);
  });

  it('checks nearby duplicates via GET /reports/nearby and maps distanceMeters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        server_time: '2026-12-09T12:00:00Z',
        data: {
          radius_m: 750,
          matches: [
            {
              id: 5,
              ticket_code: 'PST-DUPL0001',
              title: 'Tumpukan Sampah Liar Jeruklegi',
              status: 'IN_PROGRESS',
              upvote_count: 14,
              latitude: -7.635,
              longitude: 109.018,
              distance_m: 42,
              thumbnail_url: '/storage/reports/seed-before-thumb.webp',
              created_at: '2026-12-08T10:00:00Z',
            },
          ],
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const matches = await pastaraService.checkNearbyDuplicates({
      categoryId: '3',
      latitude: -7.6351,
      longitude: 109.0181,
    });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain('/reports/nearby?');
    expect(url).toContain('category_id=3');
    expect(matches).toHaveLength(1);
    expect(matches[0].distanceMeters).toBe(42);
    expect(matches[0].report.ticketCode).toBe('PST-DUPL0001');
  });

  it('submits multipart FormData via POST /reports with binary photos[] and optional title', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          server_time: '2026-12-09T12:05:00Z',
          data: {
            id: 99,
            ticket_code: 'PST-NEW99001',
            status: 'ROUTED_TO_UNIT',
            is_secret: true,
            opd_unit: { id: 4, code: 'DISDIKBUD', name: 'Dinas Pendidikan dan Kebudayaan' },
            secret_token: 'TKN-ABCD-1234',
          },
        },
        201,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const photo = new File([new Uint8Array([1, 2, 3])], 'bukti.jpg', { type: 'image/jpeg' });
    const res = await pastaraService.createReport({
      categoryId: '6',
      districtId: '19',
      villageId: '39',
      latitude: -7.589,
      longitude: 108.771,
      addressHint: 'Depan SD Negeri Purwodadi',
      title: '   ',
      description: 'Pagar sekolah rusak parah dan membahayakan siswa saat jam pulang sekolah.',
      isSecret: true,
      photoDataUrls: ['blob:preview-1'],
      photoFiles: [photo],
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/reports');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    const fd = init.body as FormData;
    expect(fd.get('category_id')).toBe('6');
    expect(fd.get('is_secret')).toBe('1');
    expect(fd.get('title')).toBeNull();
    expect(fd.getAll('photos[]')).toHaveLength(1);
    expect((fd.getAll('photos[]')[0] as File).name).toBe('bukti.jpg');

    expect(res.report.ticketCode).toBe('PST-NEW99001');
    expect(res.report.opdUnitId).toBe('4');
    expect(res.secretToken).toBe('TKN-ABCD-1234');
  });

  it('loads role dashboard overview, paginated citizen tabs, and unwatch via PATCH /reports/{id}/watch', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T12:10:00Z',
          data: {
            scope: 'CITIZEN',
            total_reports: 6,
            kpi_groups: {
              not_started: 1,
              in_progress: 2,
              waiting_confirm_or_disputed: 1,
              budget_scheduled: 1,
              done: 1,
              rejected: 0,
            },
            counts_by_status: {
              SUBMITTED: 0,
              ROUTED_TO_UNIT: 1,
              REJECTED: 0,
              BUDGET_SCHEDULED: 1,
              IN_PROGRESS: 2,
              PENDING_CITIZEN_SIGN_OFF: 1,
              DISPUTED: 0,
              REOPENED_BY_AUDIT: 0,
              VERIFIED_CLOSED: 1,
              AUTO_VERIFIED_CLOSED: 0,
              CLOSED_BY_AUDIT: 0,
            },
            daily_trend: [{ date: '2026-12-09', incoming: 2, completed: 1 }],
            by_category: [{ category_id: 2, code: 'CAT-02', name: 'Lampu Jalan', short_name: 'Lampu & Lalu Lintas', count: 3 }],
            map_points: [
              {
                id: 3,
                ticket_code: 'PST-ESCROW01',
                title: 'Lampu PJU Padam',
                status: 'PENDING_CITIZEN_SIGN_OFF',
                status_label: 'Menunggu Konfirmasi Warga',
                latitude: -7.7188,
                longitude: 109.0154,
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T12:10:02Z',
          data: [
            {
              id: 3,
              ticket_code: 'PST-ESCROW01',
              title: 'Lampu PJU Padam',
              status: 'PENDING_CITIZEN_SIGN_OFF',
              is_own_report: true,
              created_at: '2026-12-09T02:00:00Z',
            },
          ],
          meta: { current_page: 1, last_page: 2, per_page: 10, total: 12 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T12:10:05Z',
          data: { report_id: 5, ticket_code: 'PST-DUPL0001', is_watching: false },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const overview = await pastaraService.getDashboardOverview(10);
    expect(overview.totalReports).toBe(6);
    expect(overview.kpiGroups.waitingConfirmOrDisputed).toBe(1);
    expect(overview.mapPoints[0].ticketCode).toBe('PST-ESCROW01');

    const tabRes = await pastaraService.listCitizenReports({
      tab: 'mine',
      q: 'pju',
      statusGroup: 'WAITING_CONFIRM',
      sort: 'oldest',
      page: 1,
      perPage: 10,
    });
    const [tabUrl] = fetchMock.mock.calls[1] as [string];
    expect(tabUrl).toContain('/citizen/reports?');
    expect(tabUrl).toContain('tab=mine');
    expect(tabUrl).toContain('status_group=waiting_confirm');
    expect(tabUrl).toContain('sort=oldest');
    expect(tabRes.meta.total).toBe(12);
    expect(tabRes.reports[0].isOwnReport).toBe(true);

    const watchRes = await pastaraService.toggleWatchReport('5', false);
    const [watchUrl, watchInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(watchUrl).toBe('http://localhost:8000/api/v1/reports/5/watch');
    expect(watchInit.method).toBe('PATCH');
    expect(JSON.parse(String(watchInit.body))).toEqual({ is_watching: false });
    expect(watchRes.isWatching).toBe(false);
  });

  it('executes Escrow Sign-Off approve, multipart veto reject, and secret-token micro-rating', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T12:15:00Z',
          data: {
            id: 3,
            ticket_code: 'PST-ESCROW01',
            title: 'Lampu PJU Padam',
            status: 'VERIFIED_CLOSED',
            permissions: { can_upvote: false, can_sign_off: false, can_rate: true },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T12:15:05Z',
          data: {
            id: 2,
            ticket_code: 'PST-PURW2027',
            title: 'Aduan Keamanan Siswa',
            status: 'DISPUTED',
            is_secret: true,
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            server_time: '2026-12-09T12:15:10Z',
            data: {
              report_id: 2,
              ticket_code: 'PST-PURW2027',
              speed_score: 5,
              physical_quality_score: 4,
              comment: 'Tindak lanjut sangat baik.',
              created_at: '2026-12-09T12:15:10Z',
            },
          },
          201,
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const approved = await pastaraService.submitCitizenSignOff({
      reportId: '3',
      ticketCode: 'PST-ESCROW01',
      decision: 'APPROVE',
    });
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      'http://localhost:8000/api/v1/reports/PST-ESCROW01/sign-off/approve',
    );
    expect(approved.status).toBe('VERIFIED_CLOSED');
    expect(approved.permissions?.canRate).toBe(true);

    const counterPhoto = new File([new Uint8Array([9, 8, 7])], 'veto.png', { type: 'image/png' });
    const rejected = await pastaraService.submitCitizenSignOff({
      reportId: '2',
      ticketCode: 'PST-PURW2027',
      decision: 'REJECT',
      reason: 'Pagar sekolah di sisi selatan masih terbuka dan belum diperbaiki sama sekali.',
      counterPhotoFiles: [counterPhoto],
      secretToken: 'tkn-demo-2027',
    });
    const [rejectUrl, rejectInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(rejectUrl).toBe('http://localhost:8000/api/v1/reports/PST-PURW2027/sign-off/reject');
    expect(rejectInit.body).toBeInstanceOf(FormData);
    const rejectFd = rejectInit.body as FormData;
    expect(rejectFd.get('secret_token')).toBe('TKN-DEMO-2027');
    expect(rejectFd.getAll('photos[]')).toHaveLength(1);
    expect(rejected.status).toBe('DISPUTED');

    clearAuthToken(); // verify secret_token rating works even without Bearer token
    const rating = await pastaraService.submitMicroRating({
      reportId: '2',
      ticketCode: 'PST-PURW2027',
      speedScore: 5,
      physicalQualityScore: 4,
      comment: 'Tindak lanjut sangat baik.',
      secretToken: 'tkn-demo-2027',
    });
    const [rateUrl, rateInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(rateUrl).toBe('http://localhost:8000/api/v1/reports/PST-PURW2027/rating');
    expect(JSON.parse(String(rateInit.body))).toEqual({
      speed_score: 5,
      physical_quality_score: 4,
      comment: 'Tindak lanjut sangat baik.',
      secret_token: 'TKN-DEMO-2027',
    });
    expect(rating.speedScore).toBe(5);
    expect(rating.physicalQualityScore).toBe(4);
  });
});
