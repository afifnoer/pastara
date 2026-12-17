import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthToken,
  getAuthToken,
  onUnauthorized,
  setApiModeOverride,
  setAuthToken,
} from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';

function jsonResponse(payload: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('Fase 1 — Live M01 Auth & Profile + M10 Notifications', () => {
  beforeEach(() => {
    clearAuthToken();
    setApiModeOverride('live');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthToken();
    setApiModeOverride(null);
  });

  it('logs in via POST /auth/login, stores Sanctum Bearer token, and maps UserResource', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        server_time: '2026-12-09T09:10:00Z',
        data: {
          token: '1|sanctum_live_token',
          user: {
            id: 11,
            name: 'Admin DPUPR Cilacap',
            email: 'admin.dpupr@pastara.id',
            phone: '081200000002',
            role: 'ADMIN_UNIT',
            opd_unit_id: 1,
            is_active: true,
            created_at: '2026-12-01T00:00:00Z',
          },
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.login('  Admin.dpupr@pastara.id ', 'Pastara2027!');

    expect(res.token).toBe('1|sanctum_live_token');
    expect(getAuthToken()).toBe('1|sanctum_live_token');
    expect(res.user).toMatchObject({
      id: '11',
      email: 'admin.dpupr@pastara.id',
      role: 'ADMIN_UNIT',
      opdUnitId: '1',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/auth/login');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      email: 'Admin.dpupr@pastara.id',
      password: 'Pastara2027!',
    });
  });

  it('enforces strict case-sensitive email matching in mock login mode', async () => {
    setApiModeOverride('mock');

    await expect(pastaraService.login('Warga@cilacap.demo', 'Pastara2027')).rejects.toMatchObject({
      status: 401,
    });

    const res = await pastaraService.login('warga@cilacap.demo', 'Pastara2027');
    expect(res.user.email).toBe('warga@cilacap.demo');
  });

  it('registers citizen via POST /auth/register with password_confirmation and nullable phone', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          server_time: '2026-12-09T09:11:00Z',
          data: {
            token: '2|new_warga_token',
            user: {
              id: 99,
              name: 'Siti Aminah',
              email: 'siti@warga.id',
              phone: null,
              role: 'WARGA',
              opd_unit_id: null,
              is_active: true,
              created_at: '2026-12-09T09:11:00Z',
            },
          },
        },
        201,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await pastaraService.registerWarga({
      name: '  Siti Aminah ',
      email: 'Siti@Warga.ID',
      phone: '   ',
      password: 'Password123',
      passwordConfirmation: 'Password123',
    });

    expect(getAuthToken()).toBe('2|new_warga_token');
    expect(res.user.role).toBe('WARGA');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/auth/register');
    expect(JSON.parse(String(init.body))).toEqual({
      name: 'Siti Aminah',
      email: 'siti@warga.id',
      phone: null,
      password: 'Password123',
      password_confirmation: 'Password123',
    });
  });

  it('skips network call in getSessionUser when no token exists, and clears session on 401 from /auth/me', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await pastaraService.getSessionUser()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    setAuthToken('stale_token');
    const unauthSpy = vi.fn();
    const unsub = onUnauthorized(unauthSpy);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Token kedaluwarsa.' },
        },
        401,
      ),
    );

    expect(await pastaraService.getSessionUser()).toBeNull();
    expect(getAuthToken()).toBeNull();
    expect(unauthSpy).toHaveBeenCalledTimes(1);
    unsub();
  });

  it('updates profile via PATCH /auth/profile (direct UserResource) and changes password via PUT /auth/password', async () => {
    setAuthToken('valid_token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T09:12:00Z',
          data: {
            id: 5,
            name: 'Warga Baru',
            email: 'warga.demo@pastara.id',
            phone: '081234567899',
            role: 'WARGA',
            opd_unit_id: null,
            is_active: true,
            created_at: '2026-12-01T00:00:00Z',
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T09:12:30Z',
          data: { message: 'Kata sandi berhasil diperbarui.' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const updated = await pastaraService.updateProfile({ name: 'Warga Baru', phone: '081234567899' });
    expect(updated.name).toBe('Warga Baru');
    expect(updated.phone).toBe('081234567899');

    await pastaraService.changePassword({
      oldPassword: 'Pastara2027!',
      newPassword: 'NewPassword2027',
      confirmPassword: 'NewPassword2027',
    });

    const [profileUrl, profileInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(profileUrl).toBe('http://localhost:8000/api/v1/auth/profile');
    expect(profileInit.method).toBe('PATCH');

    const [passUrl, passInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(passUrl).toBe('http://localhost:8000/api/v1/auth/password');
    expect(passInit.method).toBe('PUT');
    expect(JSON.parse(String(passInit.body))).toEqual({
      current_password: 'Pastara2027!',
      password: 'NewPassword2027',
      password_confirmation: 'NewPassword2027',
    });
  });

  it('clears local token on logout even if POST /auth/logout fails', async () => {
    setAuthToken('token_to_revoke');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    await pastaraService.logout();
    expect(getAuthToken()).toBeNull();
  });

  it('fetches notification feed and marks single/all notifications read via POST /notifications/read-all', async () => {
    setAuthToken('notif_token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T09:15:00Z',
          data: {
            unread_count: 3,
            items: [
              {
                id: 501,
                type: 'REPORT_ASSIGNED',
                title: 'Laporan ditangani',
                message: 'Petugas menuju lokasi.',
                is_read: false,
                read_at: null,
                created_at: '2026-12-09T09:00:00Z',
                report: { id: 12, ticket_code: 'PST-ESCROW01' },
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T09:15:10Z',
          data: { marked_count: 1, unread_count: 2 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-09T09:15:20Z',
          data: { marked_count: 2, unread_count: 0 },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const feed = await pastaraService.getNotificationFeed();
    expect(feed.unreadCount).toBe(3);
    expect(feed.items[0]).toMatchObject({
      id: '501',
      ticketCode: 'PST-ESCROW01',
      isRead: false,
    });

    await pastaraService.markNotificationRead('501');
    const [singleUrl, singleInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(singleUrl).toBe('http://localhost:8000/api/v1/notifications/read-all');
    expect(JSON.parse(String(singleInit.body))).toEqual({ notification_ids: [501] });

    await pastaraService.markAllNotificationsRead();
    const [allUrl, allInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(allUrl).toBe('http://localhost:8000/api/v1/notifications/read-all');
    expect(JSON.parse(String(allInit.body))).toEqual({});
  });

  it('uploads and deletes profile avatar via POST/DELETE /auth/avatar and maps avatar_url', async () => {
    setAuthToken('avatar_token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-14T06:50:00Z',
          data: {
            id: 7,
            name: 'Petugas Teknis DPUPR',
            email: 'petugas.dpupr@pastara.id',
            phone: '081200000007',
            avatar_url: 'http://127.0.0.1:8000/storage/avatars/7/sample.webp',
            role: 'PETUGAS',
            opd_unit_id: 1,
            is_active: true,
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          server_time: '2026-12-14T06:50:10Z',
          data: {
            id: 7,
            name: 'Petugas Teknis DPUPR',
            email: 'petugas.dpupr@pastara.id',
            phone: '081200000007',
            avatar_url: null,
            role: 'PETUGAS',
            opd_unit_id: 1,
            is_active: true,
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['fake-bytes'], 'avatar.jpg', { type: 'image/jpeg' });
    const uploaded = await pastaraService.uploadProfileAvatar(file);
    expect(uploaded.avatarUrl).toBe('http://127.0.0.1:8000/storage/avatars/7/sample.webp');

    const [uploadUrl, uploadInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(uploadUrl).toBe('http://localhost:8000/api/v1/auth/avatar');
    expect(uploadInit.method).toBe('POST');
    expect(uploadInit.body).toBeInstanceOf(FormData);

    const deleted = await pastaraService.deleteProfileAvatar();
    expect(deleted.avatarUrl).toBeNull();
    const [delUrl, delInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(delUrl).toBe('http://localhost:8000/api/v1/auth/avatar');
    expect(delInit.method).toBe('DELETE');
  });
});
