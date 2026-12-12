import { PastaraApiError, type PaginationMeta } from '@/types/pastara';

const TOKEN_STORAGE_KEY = 'pastara_api_token_v1';

type ApiMode = 'live' | 'mock';
type UnauthorizedListener = () => void;

let apiModeOverride: ApiMode | null = null;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function setApiModeOverride(mode: ApiMode | null): void {
  apiModeOverride = mode;
}

interface PastaraRuntimeEnv {
  VITE_API_MODE?: string;
  VITE_API_BASE_URL?: string;
  VITE_SHOW_DEMO_ACCOUNTS?: string;
}

function getRuntimeEnv(): PastaraRuntimeEnv {
  if (typeof window === 'undefined') {
    return {};
  }
  return window.__PASTARA_ENV__ ?? {};
}

export function resolveApiMode(runtimeEnv: PastaraRuntimeEnv, buildEnv: PastaraRuntimeEnv): ApiMode {
  const runtimeRaw = String(runtimeEnv.VITE_API_MODE ?? '').trim().toLowerCase();
  if (runtimeRaw === 'live') return 'live';
  if (runtimeRaw === 'mock') return 'mock';

  const buildRaw = String(buildEnv.VITE_API_MODE ?? '').trim().toLowerCase();
  if (buildRaw === 'live') return 'live';
  if (buildRaw === 'mock') return 'mock';

  return 'mock';
}

export function resolveApiBaseUrl(runtimeEnv: PastaraRuntimeEnv, buildEnv: PastaraRuntimeEnv): string {
  const runtimeConfigured = String(runtimeEnv.VITE_API_BASE_URL ?? '').trim();
  const buildConfigured = String(buildEnv.VITE_API_BASE_URL ?? '').trim();
  const configured = runtimeConfigured || buildConfigured;
  return (configured || 'http://localhost:8000/api/v1').replace(/\/+$/, '');
}

function parseOptionalBooleanFlag(raw?: string): boolean | null {
  const normalized = String(raw ?? '').trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return null;
}

export function resolveShowDemoAccounts(
  runtimeEnv: PastaraRuntimeEnv,
  buildEnv: PastaraRuntimeEnv,
  isProd: boolean,
): boolean {
  const runtimeFlag = parseOptionalBooleanFlag(runtimeEnv.VITE_SHOW_DEMO_ACCOUNTS);
  if (runtimeFlag !== null) return runtimeFlag;

  const buildFlag = parseOptionalBooleanFlag(buildEnv.VITE_SHOW_DEMO_ACCOUNTS);
  if (buildFlag !== null) return buildFlag;

  return !isProd;
}

export function shouldShowDemoAccounts(): boolean {
  return resolveShowDemoAccounts(
    getRuntimeEnv(),
    {
      VITE_SHOW_DEMO_ACCOUNTS: import.meta.env.VITE_SHOW_DEMO_ACCOUNTS,
    },
    Boolean(import.meta.env.PROD),
  );
}

export function getApiMode(): ApiMode {
  if (apiModeOverride !== null) {
    return apiModeOverride;
  }

  // Keep Vitest deterministic even when a developer has VITE_API_MODE=live in local .env
  if (import.meta.env.MODE === 'test') {
    return 'mock';
  }

  return resolveApiMode(getRuntimeEnv(), {
    VITE_API_MODE: import.meta.env.VITE_API_MODE,
    VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  });
}

export function isLiveApiMode(): boolean {
  return getApiMode() === 'live';
}

export function getApiBaseUrl(): string {
  if (import.meta.env.MODE === 'test') {
    return 'http://localhost:8000/api/v1';
  }
  return resolveApiBaseUrl(getRuntimeEnv(), {
    VITE_API_MODE: import.meta.env.VITE_API_MODE,
    VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  });
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  clearAuthToken();
  unauthorizedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  });
}

export interface ApiSuccessResult<T> {
  data: T;
  serverTime: string;
  meta?: PaginationMeta;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  formData?: FormData;
  /** Set false for public endpoints that should never trigger global 401 logout. */
  skipUnauthorizedHandler?: boolean;
  signal?: AbortSignal;
}

interface RawPaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

interface RawSuccessEnvelope<T> {
  success: true;
  server_time?: string;
  data: T;
  meta?: RawPaginationMeta;
}

interface RawErrorEnvelope {
  success: false;
  server_time?: string;
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string | string[]>;
  };
  message?: string;
  errors?: Record<string, string | string[]>;
}

function normalizeErrorFields(
  rawFields?: Record<string, string | string[]> | null,
): Record<string, string> | undefined {
  if (!rawFields || typeof rawFields !== 'object') {
    return undefined;
  }

  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawFields)) {
    if (Array.isArray(value)) {
      normalized[key] = String(value[0] ?? '');
    } else if (value !== null && value !== undefined) {
      normalized[key] = String(value);
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | null | undefined>,
): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${base}${normalizedPath}`;

  if (!query) return url;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }

  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiSuccessResult<T>> {
  const method = options.method ?? 'GET';
  const url = buildUrl(path, options.query);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let fetchBody: BodyInit | undefined;
  if (options.formData) {
    fetchBody = options.formData;
  } else if (typeof FormData !== 'undefined' && options.body instanceof FormData) {
    fetchBody = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: fetchBody,
      signal: options.signal,
    });
  } catch {
    throw new PastaraApiError(
      0,
      'NETWORK_ERROR',
      'Tidak dapat terhubung ke server PASTARA. Periksa koneksi jaringan Anda.',
    );
  }

  let parsed: RawSuccessEnvelope<T> | RawErrorEnvelope | null = null;
  try {
    parsed = (await response.json()) as RawSuccessEnvelope<T> | RawErrorEnvelope;
  } catch {
    parsed = null;
  }

  if (!response.ok || (parsed && 'success' in parsed && parsed.success === false)) {
    const errPayload = parsed && 'error' in parsed ? parsed.error : undefined;
    const rawFields =
      errPayload?.fields ?? (parsed && 'errors' in parsed ? parsed.errors : undefined);
    const fields = normalizeErrorFields(rawFields);
    const code = errPayload?.code ?? (response.status === 429 ? 'TOO_MANY_REQUESTS' : 'HTTP_ERROR');

    let message =
      errPayload?.message ??
      (parsed && 'message' in parsed && typeof parsed.message === 'string' ? parsed.message : null) ??
      'Terjadi kesalahan saat memproses permintaan.';

    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      if (retryAfter && !message.includes(retryAfter)) {
        message = `${message} (Coba lagi dalam ${retryAfter} detik).`;
      }
    }

    if (response.status === 401 && token && !options.skipUnauthorizedHandler) {
      notifyUnauthorized();
    }

    throw new PastaraApiError(response.status, code, message, fields);
  }

  const envelope = parsed as RawSuccessEnvelope<T> | null;
  const meta: PaginationMeta | undefined = envelope?.meta
    ? {
        currentPage: envelope.meta.current_page,
        lastPage: envelope.meta.last_page,
        perPage: envelope.meta.per_page,
        total: envelope.meta.total,
      }
    : undefined;

  return {
    data: (envelope ? envelope.data : undefined) as T,
    serverTime: envelope?.server_time ?? new Date().toISOString(),
    meta,
  };
}
