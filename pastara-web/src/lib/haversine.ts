import { ACTIVE_NON_FINAL_STATUSES } from '@/config/statuses';
import type { NearbyMatch, Report } from '@/types/pastara';

const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Computes great-circle distance in meters using the Haversine formula (FR-010, BR-015, BR-019).
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Finds up to 5 closest active, non-secret, same-category reports within the category's dynamic radius.
 * Satisfies FR-010, BR-015, BR-016.
 */
export function findNearbyDuplicates(
  reports: Report[],
  params: {
    categoryId: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
  },
): NearbyMatch[] {
  const { categoryId, latitude, longitude, radiusMeters } = params;
  return reports
    .filter(
      (r) =>
        !r.isSecret &&
        r.categoryId === categoryId &&
        ACTIVE_NON_FINAL_STATUSES.includes(r.status),
    )
    .map((report) => ({
      report,
      distanceMeters: haversineDistanceMeters(
        latitude,
        longitude,
        report.latitude,
        report.longitude,
      ),
    }))
    .filter((item) => item.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 5);
}
