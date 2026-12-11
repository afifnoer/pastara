import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolvePostLoginRoute } from '@/lib/authRedirect';
import { validateDocumentFile, validatePhotoFiles } from '@/lib/fileUpload';
import {
  apiRequest,
  clearAuthToken,
  getAuthToken,
  isLiveApiMode,
  onUnauthorized,
  resolveApiBaseUrl,
  resolveApiMode,
  resolveShowDemoAccounts,
  setApiModeOverride,
  setAuthToken,
} from '@/services/httpClient';
import {
  mapAuditLog,
  mapCategory,
  mapDashboardOverview,
  mapDistrict,
  mapNotification,
  mapReport,
  mapScorecard,
  mapSlaZone,
  mapUser,
  mapVillage,
} from '@/services/mappers';
import { PastaraApiError } from '@/types/pastara';

describe('Fase 0 — httpClient', () => {
  beforeEach(() => {
    clearAuthToken();
    setApiModeOverride(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthToken();
    setApiModeOverride(null);
  });

  it('defaults to mock mode in test environment and respects live mode override', () => {
    expect(isLiveApiMode()).toBe(false);
    setApiModeOverride('live');
    expect(isLiveApiMode()).toBe(true);
    setApiModeOverride('mock');
    expect(isLiveApiMode()).toBe(false);
  });

  it('prefers runtime window.__PASTARA_ENV__ over build-time Vite env for Docker/Dokploy', () => {
    expect(
      resolveApiMode({ VITE_API_MODE: 'live' }, { VITE_API_MODE: 'mock' }),
    ).toBe('live');
    expect(
      resolveApiMode({}, { VITE_API_MODE: 'live' }),
    ).toBe('live');
    expect(
      resolveApiMode({}, {}),
    ).toBe('mock');

    expect(
      resolveApiBaseUrl(
        { VITE_API_BASE_URL: 'https://staging.afiefnoer.my.id/api/v1/' },
        { VITE_API_BASE_URL: 'http://localhost:8000/api/v1' },
      ),
    ).toBe('https://staging.afiefnoer.my.id/api/v1');
    expect(
      resolveApiBaseUrl({}, { VITE_API_BASE_URL: '/api/v1/' }),
    ).toBe('/api/v1');

    // VITE_SHOW_DEMO_ACCOUNTS runtime toggle overrides build-time env and production default
    expect(resolveShowDemoAccounts({ VITE_SHOW_DEMO_ACCOUNTS: 'true' }, {}, true)).toBe(true);
    expect(resolveShowDemoAccounts({ VITE_SHOW_DEMO_ACCOUNTS: '1' }, {}, true)).toBe(true);
    expect(
      resolveShowDemoAccounts({ VITE_SHOW_DEMO_ACCOUNTS: 'false' }, { VITE_SHOW_DEMO_ACCOUNTS: 'true' }, false),
    ).toBe(false);
    expect(resolveShowDemoAccounts({}, { VITE_SHOW_DEMO_ACCOUNTS: 'true' }, true)).toBe(true);
    expect(resolveShowDemoAccounts({}, {}, true)).toBe(false);
    expect(resolveShowDemoAccounts({}, {}, false)).toBe(true);
  });

  it('prevents cross-role post-login redirect to another role workspace', () => {
    expect(resolvePostLoginRoute('PETUGAS', '/admin-unit')).toBe('/petugas');
    expect(resolvePostLoginRoute('SUPER_ADMIN', '/inspektorat')).toBe('/super-admin');
    expect(resolvePostLoginRoute('ADMIN_UNIT', '/admin-unit')).toBe('/admin-unit');
    expect(resolvePostLoginRoute('WARGA', '/lapor')).toBe('/lapor');
    expect(resolvePostLoginRoute('PETUGAS', '/tiket/PST-SADA2027')).toBe('/tiket/PST-SADA2027');
    expect(resolvePostLoginRoute('WARGA', '//evil.example/phish')).toBe('/warga');
  });

  it('attaches Bearer token, serializes query params, and parses ApiResponse envelope + pagination meta', async () => {
    setAuthToken('sanctum_token_123');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          server_time: '2026-12-09T09:00:00Z',
          data: [{ id: 1 }],
          meta: { current_page: 2, last_page: 5, per_page: 10, total: 48 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await apiRequest<Array<{ id: number }>>('/public/reports', {
      query: { q: 'jalan', per_page: 10, empty: '', omitted: undefined },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe('http://localhost:8000/api/v1/public/reports?q=jalan&per_page=10');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sanctum_token_123');
    expect((init.headers as Record<string, string>).Accept).toBe('application/json');
    expect(res.serverTime).toBe('2026-12-09T09:00:00Z');
    expect(res.meta).toEqual({ currentPage: 2, lastPage: 5, perPage: 10, total: 48 });
  });

  it('does not set Content-Type manually when sending FormData', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, server_time: '2026-12-09T09:00:00Z', data: { ok: true } }),
        { status: 201 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const fd = new FormData();
    fd.append('title', 'Lampu jalan mati');

    await apiRequest('/reports', { method: 'POST', formData: fd });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
    expect(init.body).toBe(fd);
  });

  it('normalizes Laravel 422 error.fields (string[] -> string) into PastaraApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            server_time: '2026-12-09T09:00:00Z',
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Data tidak valid.',
              fields: {
                email: ['Email sudah terdaftar.', 'Format email tidak valid.'],
                phone: ['Format nomor HP salah.'],
              },
            },
          }),
          { status: 422 },
        ),
      ),
    );

    await expect(apiRequest('/auth/register', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
      fields: {
        email: 'Email sudah terdaftar.',
        phone: 'Format nomor HP salah.',
      },
    });
  });

  it('clears auth token and invokes onUnauthorized listeners on HTTP 401', async () => {
    setAuthToken('expired_token');
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'UNAUTHENTICATED', message: 'Sesi berakhir.' },
          }),
          { status: 401 },
        ),
      ),
    );

    await expect(apiRequest('/auth/me')).rejects.toBeInstanceOf(PastaraApiError);
    expect(getAuthToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('appends Retry-After duration on HTTP 429 Too Many Requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'TOO_MANY_REQUESTS', message: 'Terlalu banyak percobaan.' },
          }),
          { status: 429, headers: { 'Retry-After': '45' } },
        ),
      ),
    );

    await expect(apiRequest('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Terlalu banyak percobaan. (Coba lagi dalam 45 detik).',
    });
  });
});

describe('Fase 0 — DTO mappers', () => {
  it('maps User, Category (short_name), District (lat/lng), and Village (type/village_type)', () => {
    const user = mapUser({
      id: 7,
      name: 'Warga Cilacap',
      email: 'warga@pastara.id',
      phone: '081234567890',
      role: 'WARGA',
      opd_unit_id: null,
      is_active: true,
      created_at: '2026-12-01T00:00:00Z',
    });
    expect(user.id).toBe('7');
    expect(user.opdUnitId).toBeNull();

    const cat = mapCategory({
      id: 1,
      code: 'CAT-01',
      name: 'Jalan & Jembatan Rusak',
      short_name: 'Jalan & Jembatan',
      default_opd_unit_id: 2,
      default_sla_hours: 72,
      issue_type: 'LINEAR',
      duplicate_radius_m: 750,
      geotag_tolerance_m: 500,
      recommend_secret: false,
    });
    expect(cat.shortName).toBe('Jalan & Jembatan');
    expect(cat.defaultUnitId).toBe('2');

    const dist = mapDistrict({
      id: 22,
      code: '33.01.22',
      name: 'Cilacap Tengah',
      latitude: -7.7165,
      longitude: 109.0154,
    });
    expect(dist.lat).toBe(-7.7165);
    expect(dist.lng).toBe(109.0154);

    const villageFromAdmin = mapVillage({
      id: 5,
      district_id: 14,
      opd_unit_id: 6,
      name: 'Sadabumi',
      village_type: 'DESA',
    });
    expect(villageFromAdmin.kind).toBe('DESA');
    expect(villageFromAdmin.opdUnitId).toBe('6');
  });

  it('maps BaseReportResource (photos_by_cycle, SlaZone, permissions, APBD schedule, disputes, audit_timeline)', () => {
    expect(mapSlaZone('APBD_SCHEDULED')).toBe('APBD');
    expect(mapSlaZone('GREEN')).toBe('GREEN');

    const report = mapReport({
      id: 42,
      ticket_code: 'PST-SADA2027',
      title: 'Jalan berlubang parah di Sadabumi',
      description_sanitized: 'Aspal amblas 20 meter.',
      status: 'BUDGET_SCHEDULED',
      resolution_track: 'APBD',
      current_cycle: 1,
      is_secret: false,
      upvote_count: 15,
      has_upvoted: true,
      is_own_report: false,
      permissions: { can_upvote: false, can_sign_off: false, can_rate: false },
      category: { id: 1, code: 'CAT-01', name: 'Jalan & Jembatan Rusak', issue_type: 'LINEAR' },
      opd_unit: { id: 1, code: 'DPUPR', name: 'DPUPR', level: 'OPD' },
      location: {
        latitude: -7.31,
        longitude: 108.84,
        district: { id: 14, name: 'Majenang' },
        village: { id: 28, name: 'Sadabumi', type: 'DESA' },
        address_detail: 'Ruas Sadabumi KM 4',
      },
      sla: {
        sla_hours_snapshot: 72,
        sla_zone: 'APBD_SCHEDULED',
        is_sla_overdue: false,
        is_milestone_overdue: false,
        is_late: false,
      },
      photos_by_cycle: [
        {
          cycle: 1,
          before: [{ id: 101, sequence: 1, url: 'http://localhost:8000/storage/b1.webp' }],
          after: [
            {
              id: 102,
              sequence: 1,
              url: 'http://localhost:8000/storage/a1.webp',
              distance_from_report_m: 32,
              has_geotag_warning: false,
            },
          ],
        },
      ],
      budget_schedule: {
        fiscal_year: 2027,
        proposal_ref_number: 'RKA/DPUPR/2027/01',
        target_quarter: 'Q2',
        estimated_budget: '150000000.00',
        estimated_budget_numeric: 150000000,
        document_proof_name: 'rka-dpupr-sadabumi-2027.pdf',
        document_proof_url: 'http://localhost:8000/storage/documents/rka-dpupr-sadabumi-2027.pdf',
        document_due_at: '2026-12-16T16:59:59Z',
        milestones: [
          {
            id: 9,
            quarter_label: '2027-Q1',
            progress_note: 'Dokumen DED telah diverifikasi.',
            attachment_name: 'ded.pdf',
            attachment_url: 'http://localhost:8000/storage/documents/ded.pdf',
            actor_label: 'Admin Unit · DPUPR',
            created_at: '2026-12-08T05:00:00Z',
          },
        ],
      },
      disputes: [
        {
          id: 3,
          cycle: 1,
          citizen_reason: 'Aspal belum rata di bagian tepi.',
          status: 'PENDING',
          created_at: '2026-12-08T06:00:00Z',
        },
      ],
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-08T06:00:00Z',
    });

    expect(report.id).toBe('42');
    expect(report.hasUpvoted).toBe(true);
    expect(report.permissions?.canUpvote).toBe(false);
    expect(report.photos).toHaveLength(2);
    expect(report.photos[1].distanceMeters).toBe(32);
    expect(report.budgetSchedule?.estimatedBudget).toBe(150000000);
    expect(report.budgetSchedule?.documentProofName).toBe('rka-dpupr-sadabumi-2027.pdf');
    expect(report.budgetSchedule?.milestones[0].actorLabel).toBe('Admin Unit · DPUPR');
    expect(report.disputes[0].id).toBe('3');
  });

  it('maps Scorecard, DashboardOverview, Notification, and AuditLog', () => {
    const { stats, scorecards } = mapScorecard({
      summary: {
        valid_tickets: 48,
        rejected_tickets: 4,
        budget_scheduled_apbd: 6,
        verified_closed_physical: 18,
        closed_by_audit: 2,
        pending_verification: 5,
        in_progress: 9,
        pending_sign_off: 5,
        disputed: 3,
        avg_compliance_score: 82.5,
      },
      opd_scorecard: [
        {
          opd_unit_id: 1,
          code: 'DPUPR',
          name: 'DPUPR',
          level: 'OPD',
          valid_tickets_count: 16,
          rejected_count: 1,
          budget_scheduled_count: 3,
          physical_closed_count: 6,
          closed_by_audit_count: 1,
          active_count: 5,
          disputed_count: 1,
          overdue_count: 2,
          reopened_count: 1,
          sla_compliance_rate: 85,
          physical_resolution_rate: 45,
          dispute_rate: 10,
          quality_index: 4.4,
          compliance_score: 74,
        },
      ],
    });
    expect(stats.avgComplianceScore).toBe(82.5);
    expect(stats.pendingSignOff).toBe(5);
    expect(scorecards[0].activeCount).toBe(5);
    expect(scorecards[0].disputedCount).toBe(1);

    const overview = mapDashboardOverview({
      scope: 'ADMIN_UNIT',
      total_reports: 12,
      kpi_groups: {
        not_started: 2,
        in_progress: 4,
        waiting_confirm_or_disputed: 3,
        budget_scheduled: 1,
        done: 2,
        rejected: 0,
      },
      counts_by_status: {
        SUBMITTED: 0,
        ROUTED_TO_UNIT: 2,
        REJECTED: 0,
        BUDGET_SCHEDULED: 1,
        IN_PROGRESS: 3,
        PENDING_CITIZEN_SIGN_OFF: 2,
        DISPUTED: 1,
        REOPENED_BY_AUDIT: 1,
        VERIFIED_CLOSED: 2,
        AUTO_VERIFIED_CLOSED: 0,
        CLOSED_BY_AUDIT: 0,
      },
      daily_trend: [{ date: '2026-12-09', incoming: 2, completed: 1 }],
      by_category: [{ category_id: 1, code: 'CAT-01', name: 'Jalan', short_name: 'Jalan', count: 12 }],
      map_points: [
        {
          id: 42,
          ticket_code: 'PST-SADA2027',
          title: 'Jalan rusak',
          status: 'BUDGET_SCHEDULED',
          status_label: 'Terjadwal APBD',
          latitude: -7.31,
          longitude: 108.84,
        },
      ],
    });
    expect(overview.kpiGroups.waitingConfirmOrDisputed).toBe(3);
    expect(overview.byCategory[0].shortName).toBe('Jalan');

    const notif = mapNotification(
      {
        id: 10,
        title: 'Tiket baru',
        message: 'Ada laporan baru.',
        is_read: false,
        created_at: '2026-12-09T09:00:00Z',
        report: { id: 42, ticket_code: 'PST-SADA2027' },
      },
      '5',
    );
    expect(notif.ticketCode).toBe('PST-SADA2027');
    expect(notif.isRead).toBe(false);

    const log = mapAuditLog({
      id: 99,
      actor_role: 'ADMIN_UNIT',
      actor_label: 'Admin Unit · DPUPR',
      action_type: 'ASSIGNED',
      note: 'Ditugaskan ke petugas.',
      created_at: '2026-12-09T09:00:00Z',
    });
    expect(log.actorLabel).toBe('Admin Unit · DPUPR');
  });
});

describe('Fase 0 — fileUpload binary validation', () => {
  it('validates photo files and rejects unsupported MIME or >3 photos', async () => {
    const validFile = new File(['abc'], 'foto.jpg', { type: 'image/jpeg' });
    const badFile = new File(['<svg/>'], 'xss.svg', { type: 'image/svg+xml' });

    const ok = await validatePhotoFiles([validFile], 0);
    expect(ok.error).toBeUndefined();
    expect(ok.items).toHaveLength(1);
    expect(ok.items[0].file).toBe(validFile);

    const rejectedType = await validatePhotoFiles([badFile], 0);
    expect(rejectedType.error).toContain('tidak didukung');

    const rejectedCount = await validatePhotoFiles([validFile, validFile], 2);
    expect(rejectedCount.error).toContain('Maksimal 3 foto');
  });

  it('validates APBD PDF/image documents and rejects unsupported formats', () => {
    const pdf = new File(['%PDF-1.4'], 'rka.pdf', { type: 'application/pdf' });
    const exe = new File(['MZ'], 'evil.exe', { type: 'application/octet-stream' });

    expect(validateDocumentFile(pdf).file).toBe(pdf);
    expect(validateDocumentFile(exe).error).toContain('PDF, JPG, atau PNG');
  });
});
