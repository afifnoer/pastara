import { getDefaultRouteForRole } from '@/context/AuthContext';
import type { User } from '@/types/pastara';

type AuthenticatedRole = User['role'];

const ROLE_ROUTE_RULES: Array<{ prefix: string; roles: AuthenticatedRole[] }> = [
  { prefix: '/warga', roles: ['WARGA'] },
  { prefix: '/lapor', roles: ['WARGA'] },
  { prefix: '/admin-unit', roles: ['ADMIN_UNIT'] },
  { prefix: '/petugas', roles: ['PETUGAS'] },
  { prefix: '/inspektorat', roles: ['INSPEKTORAT'] },
  { prefix: '/super-admin', roles: ['SUPER_ADMIN'] },
];

/**
 * Resolves the post-login destination safely so switching accounts across roles
 * never sends the newly logged-in user to another role's restricted workspace.
 */
export function resolvePostLoginRoute(role: AuthenticatedRole, from?: string | null): string {
  const fallback = getDefaultRouteForRole(role);
  if (!from || typeof from !== 'string') {
    return fallback;
  }

  const trimmed = from.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  const pathname = trimmed.split(/[?#]/)[0] || '/';
  if (pathname === '/masuk' || pathname === '/login' || pathname === '/daftar') {
    return fallback;
  }

  for (const rule of ROLE_ROUTE_RULES) {
    if (pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)) {
      return rule.roles.includes(role) ? trimmed : fallback;
    }
  }

  return trimmed;
}
