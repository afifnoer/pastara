import { useCallback } from 'react';
import { useSearchParams, type Location } from 'react-router-dom';

export interface TicketReturnLocationState {
  from?: string;
}

export interface TicketBackNavigation {
  to: string;
  label: string;
}

/**
 * Synchronizes a workspace page's active tab with the `?tab=` URL query parameter
 * so browser Back navigation and page reloads restore the exact tab the user visited.
 */
export function useTabSearchParam<T extends string>(
  validTabs: readonly T[],
  defaultTab: T,
  paramKey = 'tab',
): [T, (next: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(paramKey);
  const activeTab: T =
    raw && (validTabs as readonly string[]).includes(raw) ? (raw as T) : defaultTab;

  const setTab = useCallback(
    (next: T) => {
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === defaultTab) {
            updated.delete(paramKey);
          } else {
            updated.set(paramKey, next);
          }
          return updated;
        },
        { replace: true },
      );
    },
    [defaultTab, paramKey, setSearchParams],
  );

  return [activeTab, setTab];
}

/**
 * Builds React Router location state capturing the current internal path + query string
 * so TicketDetailPage can navigate back to the exact origin tab/list.
 */
export function buildTicketLinkState(
  location: Pick<Location, 'pathname' | 'search'>,
): TicketReturnLocationState {
  return {
    from: `${location.pathname}${location.search}`,
  };
}

/**
 * Resolves a safe back-link target and context-aware label for TicketDetailPage.
 * Falls back to `/peta` when opened directly or if state is missing/unsafe.
 */
export function resolveTicketBackNavigation(state: unknown): TicketBackNavigation {
  const fallback: TicketBackNavigation = {
    to: '/peta',
    label: 'Kembali ke Peta Cilacap',
  };

  if (!state || typeof state !== 'object') {
    return fallback;
  }

  const rawFrom = (state as TicketReturnLocationState).from;
  if (typeof rawFrom !== 'string') {
    return fallback;
  }

  const from = rawFrom.trim();
  if (!from.startsWith('/') || from.startsWith('//') || from.includes('\\')) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(from, 'http://pastara.local');
  } catch {
    return fallback;
  }

  if (parsed.origin !== 'http://pastara.local') {
    return fallback;
  }

  const { pathname, searchParams } = parsed;
  if (pathname.startsWith('/tiket')) {
    return fallback;
  }

  const tab = searchParams.get('tab');

  if (pathname === '/admin-unit' || pathname.startsWith('/admin-unit/')) {
    return {
      to: from,
      label: tab && tab !== 'dashboard' ? 'Kembali ke Daftar Laporan' : 'Kembali ke Panel Admin',
    };
  }

  if (pathname === '/super-admin' || pathname.startsWith('/super-admin/')) {
    return {
      to: from,
      label: tab === 'tickets' ? 'Kembali ke Daftar Laporan' : 'Kembali ke Panel Super Admin',
    };
  }

  if (pathname === '/inspektorat' || pathname.startsWith('/inspektorat/')) {
    if (tab === 'scorecard') {
      return { to: from, label: 'Kembali ke Rapor OPD' };
    }
    return {
      to: from,
      label:
        tab && tab !== 'dashboard' ? 'Kembali ke Daftar Laporan' : 'Kembali ke Panel Inspektorat',
    };
  }

  if (pathname === '/petugas' || pathname.startsWith('/petugas/')) {
    return {
      to: from,
      label: tab && tab !== 'dashboard' ? 'Kembali ke Daftar Tugas' : 'Kembali ke Panel Petugas',
    };
  }

  if (pathname === '/warga' || pathname.startsWith('/warga/')) {
    return {
      to: from,
      label:
        tab && tab !== 'dashboard' ? 'Kembali ke Daftar Laporan' : 'Kembali ke Dashboard Warga',
    };
  }

  if (pathname === '/lacak' || pathname.startsWith('/lacak/')) {
    return { to: from, label: 'Kembali ke Lacak Laporan' };
  }

  if (pathname === '/peta' || pathname.startsWith('/peta/')) {
    return { to: from, label: 'Kembali ke Peta Cilacap' };
  }

  if (pathname === '/rapor-opd' || pathname.startsWith('/rapor-opd/')) {
    return { to: from, label: 'Kembali ke Rapor Dinas' };
  }

  if (pathname === '/') {
    return { to: '/', label: 'Kembali ke Beranda' };
  }

  return fallback;
}
