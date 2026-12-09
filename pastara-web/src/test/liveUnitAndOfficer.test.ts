import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuthToken, setApiModeOverride, setAuthToken } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Fase 4 — Live M04 Admin Unit & M05 Field Officer', () => {
  beforeEach(() => {
    clearAuthToken();
    setApiModeOverride('live');
    setAuthToken('20|unit_admin_token');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthToken();
    setApiModeOverride(null);
  });

  it('loads Admin Unit workspace (unit, reports, officers with activeTasksCount) and server-side tabs', async () => {
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.includes('/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:00:00Z',
            data: {
              user: {
                id: 2,
                name: 'Admin DPUPR',
                email: 'admin.dpupr@pastara.id',
                role: 'ADMIN_UNIT',
                opd_unit_id: 1,
                is_active: true,
              },
            },
          }),
        );
      }
      if (input.includes('/unit/officers')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:00:00Z',
            data: [
              {
                id: 7,
                name: 'Petugas Teknis DPUPR',
                email: 'petugas.dpupr@pastara.id',
                phone: '081200000007',
                active_tasks_count: 3,
              },
            ],
          }),
        );
      }
      if (input.includes('/public/reference-data')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            server_time: '2026-12-09T13:00:00Z',
            data: {
              opd_units: [
                { id: 1, code: 'DPUPR', name: 'Dinas PUPR', level: 'OPD', is_active: true },
              ],
            },
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T13:00:00Z',
          data: [
            {
              id: 10,
              ticket_code: 'PST-UNIT10',
              title: 'Jalan Rusak Majenang',
              status: 'ROUTED_TO_UNIT',
              opd_unit: { id: 1, code: 'DPUPR', name: 'Dinas PUPR', level: 'OPD' },
            },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const ws = await pastaraService.getAdminUnitWorkspace();
    expect(ws.unit.code).toBe('DPUPR');
    expect(ws.officers[0]).toMatchObject({
      id: '7',
      role: 'PETUGAS',
      activeTasksCount: 3,
    });
    expect(ws.reports[0].ticketCode).toBe('PST-UNIT10');

    const paged = await pastaraService.listUnitReports({
      tab: 'verification',
      q: 'majenang',
      sort: 'oldest',
      page: 1,
      perPage: 10,
    });
    const lastCallUrl = (fetchMock.mock.calls.at(-1) as [string])[0];
    expect(lastCallUrl).toContain('/unit/reports?');
    expect(lastCallUrl).toContain('tab=verification');
    expect(lastCallUrl).toContain('q=majenang');
    expect(lastCallUrl).toContain('sort=oldest');
    expect(paged.meta.total).toBe(1);
  });

  it('executes Track 1 disposition actions (assign, reassign-officer, reroute, reject)', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T13:05:00Z',
          data: { id: 10, ticket_code: 'PST-UNIT10', title: 'Jalan Rusak', status: 'IN_PROGRESS' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await pastaraService.adminAssignTrack1({ reportId: '10', officerId: '7', note: 'Segera cek lokasi' });
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe('http://localhost:8000/api/v1/unit/reports/10/assign');
    expect(JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({
      officer_id: 7,
      note: 'Segera cek lokasi',
    });

    await pastaraService.adminChangeOfficer({
      reportId: '10',
      newOfficerId: '8',
      reason: 'Petugas awal sedang cuti lapangan',
    });
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe(
      'http://localhost:8000/api/v1/unit/reports/10/reassign-officer',
    );
    expect((fetchMock.mock.calls[1] as [string, RequestInit])[1].method).toBe('PATCH');

    await pastaraService.adminReroute({
      reportId: '10',
      targetUnitId: '2',
      newCategoryId: '2',
      reason: 'Aset lampu jalan berada di bawah kewenangan Dinas Perhubungan.',
    });
    expect((fetchMock.mock.calls[2] as [string])[0]).toBe('http://localhost:8000/api/v1/unit/reports/10/reroute');
    expect(JSON.parse(String((fetchMock.mock.calls[2] as [string, RequestInit])[1].body))).toEqual({
      target_opd_unit_id: 2,
      new_category_id: 2,
      note: 'Aset lampu jalan berada di bawah kewenangan Dinas Perhubungan.',
    });

    await pastaraService.adminReject({
      reportId: '10',
      reasonCode: 'HOAX',
      explanation: 'Hasil survei lapangan menunjukkan jalan dalam kondisi baik dan tidak rusak.',
    });
    expect((fetchMock.mock.calls[3] as [string])[0]).toBe('http://localhost:8000/api/v1/unit/reports/10/reject');
  });

  it('executes Track 2 APBD multipart schedule, quarterly milestone, and start-execution', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T13:10:00Z',
          data: { id: 11, ticket_code: 'PST-APBD11', title: 'Jembatan Rusak', status: 'BUDGET_SCHEDULED' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'rka-2027.pdf', {
      type: 'application/pdf',
    });

    await pastaraService.adminScheduleApbd({
      reportId: '11',
      fiscalYear: 2027,
      proposalRefNumber: 'RKA-DPUPR-2027-099',
      targetQuarter: 'Q2',
      estimatedBudget: 500000000,
      documentProofFile: pdf,
      notes: 'Perlu rekonstruksi pondasi jembatan sehingga masuk skema APBD 2027.',
    });
    const [schedUrl, schedInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(schedUrl).toBe('http://localhost:8000/api/v1/unit/reports/11/schedule-apbd');
    expect(schedInit.body).toBeInstanceOf(FormData);
    const schedFd = schedInit.body as FormData;
    expect(schedFd.get('proposal_ref_number')).toBe('RKA-DPUPR-2027-099');
    expect((schedFd.get('document_proof') as File).name).toBe('rka-2027.pdf');

    await pastaraService.adminUpdateMilestone({
      reportId: '11',
      quarterLabel: '2026-Q4',
      note: 'Dokumen DED dan lelang dini telah diserahkan ke unit pengadaan.',
      attachmentFile: pdf,
    });
    const [msUrl, msInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(msUrl).toBe('http://localhost:8000/api/v1/unit/reports/11/apbd-milestones');
    expect(msInit.body).toBeInstanceOf(FormData);
    expect((msInit.body as FormData).get('quarter_label')).toBe('2026-Q4');

    await pastaraService.adminStartApbdExecution({
      reportId: '11',
      targetDate: '2027-04-30',
      officerId: '7',
    });
    const [execUrl, execInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(execUrl).toBe('http://localhost:8000/api/v1/unit/reports/11/start-execution');
    expect(JSON.parse(String(execInit.body))).toEqual({
      execution_target_date: '2027-04-30',
      officer_id: 7,
    });
  });

  it('lists officer tasks, submits progress photos, and uploads after evidence with device GPS', async () => {
    setAuthToken('21|officer_token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T13:15:00Z',
          data: [
            { id: 15, ticket_code: 'PST-REOPEN1', title: 'Perbaikan Ulang', status: 'REOPENED_BY_AUDIT' },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            server_time: '2026-12-09T13:16:00Z',
            data: { id: 15, ticket_code: 'PST-REOPEN1', title: 'Perbaikan Ulang', status: 'REOPENED_BY_AUDIT' },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T13:20:00Z',
          data: {
            id: 15,
            ticket_code: 'PST-REOPEN1',
            title: 'Perbaikan Ulang',
            status: 'PENDING_CITIZEN_SIGN_OFF',
            geotag: { geotag_warning: true, geotag_distance_m: 145 },
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const tasks = await pastaraService.listOfficerTasks({ status: 'reopened', q: 'ulang' });
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain(
      '/officer/tasks?status=reopened&q=ulang',
    );
    expect(tasks.reports[0].ticketCode).toBe('PST-REOPEN1');

    const photo = new File([new Uint8Array([1, 2, 3])], 'after.jpg', { type: 'image/jpeg' });
    await pastaraService.petugasAddProgress({
      reportId: '15',
      note: 'Tim sudah tiba di titik kerusakan dan melakukan pembersihan awal.',
      photoFiles: [photo],
    });
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe(
      'http://localhost:8000/api/v1/officer/tasks/15/progress',
    );
    expect((fetchMock.mock.calls[1] as [string, RequestInit])[1].body).toBeInstanceOf(FormData);

    const ev = await pastaraService.petugasUploadAfterEvidence({
      reportId: '15',
      actionNote: 'Lubang jalan telah ditambal ulang dengan aspal hotmix secara merata.',
      photoDataUrls: ['blob:after-1'],
      photoFiles: [photo],
      capturedLat: -7.7189,
      capturedLng: 109.0155,
    });
    const [evUrl, evInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(evUrl).toBe('http://localhost:8000/api/v1/officer/tasks/15/evidence');
    expect(evInit.body).toBeInstanceOf(FormData);
    const evFd = evInit.body as FormData;
    expect(evFd.get('device_latitude')).toBe('-7.7189');
    expect(evFd.get('device_longitude')).toBe('109.0155');
    expect(ev.geotagWarning).toBe(true);
    expect(ev.distanceMeters).toBe(145);
    expect(ev.report.status).toBe('PENDING_CITIZEN_SIGN_OFF');
  });
});
