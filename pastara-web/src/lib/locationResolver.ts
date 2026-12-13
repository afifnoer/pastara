import { isWithinCilacapBounds } from '@/config/regions';
import { haversineDistanceMeters } from '@/lib/haversine';
import type { District, Village } from '@/types/pastara';

export interface ReverseGeocodeAddress {
  village?: string;
  suburb?: string;
  hamlet?: string;
  neighbourhood?: string;
  quarter?: string;
  town?: string;
  municipality?: string;
  city_district?: string;
  district?: string;
  county?: string;
  state_district?: string;
  city?: string;
  state?: string;
  country_code?: string;
  road?: string;
}

export interface ResolvedRegionResult {
  district: District | null;
  village: Village | null;
  districtMatchedBy: 'geocode' | 'nearest' | 'none';
  villageMatchedBy: 'geocode' | 'fallback_first' | 'none';
  detectedAreaLabel: string | null;
  detectedRoad: string | null;
  isOutsideCilacap: boolean;
  detectedRegency: string | null;
}

const ADMIN_PREFIX_REGEX =
  /^(?:kecamatan|kec\.?|kelurahan|kel\.?|desa|ds\.?|kabupaten|kab\.?)\s+/i;

const geocodeCache = new Map<string, ReverseGeocodeAddress | null>();
const MAX_CACHE_ENTRIES = 120;

export function clearGeocodeCache(): void {
  geocodeCache.clear();
}

/**
 * Normalizes an Indonesian administrative region name for resilient matching
 * against master data (`districts` and `villages`).
 */
export function normalizeRegionName(raw: string): string {
  let text = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip repeated leading administrative prefixes (e.g., "Kec. Cilacap Tengah" -> "cilacap tengah")
  while (ADMIN_PREFIX_REGEX.test(text)) {
    text = text.replace(ADMIN_PREFIX_REGEX, '').trim();
  }

  return text;
}

export function compactRegionName(raw: string): string {
  return normalizeRegionName(raw).replace(/\s+/g, '');
}

export function formatAccuracyMeters(meters: number): string {
  const rounded = Math.max(1, Math.round(meters));
  if (rounded >= 1000) {
    return `±${(rounded / 1000).toFixed(1).replace('.', ',')} km`;
  }
  return `±${rounded} m`;
}

/**
 * Finds the nearest Kecamatan from master data using Haversine great-circle distance.
 * Always available offline as a deterministic fallback for points inside Kabupaten Cilacap.
 */
export function findNearestDistrict(
  lat: number,
  lng: number,
  districts: ReadonlyArray<District>,
): District | null {
  let nearest: District | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const district of districts) {
    if (!Number.isFinite(district.lat) || !Number.isFinite(district.lng)) continue;
    const distance = haversineDistanceMeters(lat, lng, district.lat, district.lng);
    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = district;
    }
  }

  return nearest;
}

function collectUniqueStrings(values: ReadonlyArray<string | undefined>): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const val of values) {
    if (typeof val !== 'string') continue;
    const trimmed = val.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(trimmed);
  }
  return list;
}

/**
 * Administrative boundary check from reverse-geocoded OSM address fields.
 * Catches neighboring regencies near border edges (e.g., Banyumas, Brebes, Kebumen, Ciamis).
 */
export function isAddressOutsideCilacap(address: ReverseGeocodeAddress): {
  outside: boolean;
  regency: string | null;
} {
  const country = address.country_code?.trim().toLowerCase();
  if (country && country !== 'id') {
    return {
      outside: true,
      regency: address.city || address.county || address.state || country.toUpperCase(),
    };
  }

  const state = address.state?.trim();
  if (state) {
    const normState = normalizeRegionName(state);
    if (!normState.includes('jawa tengah') && !normState.includes('central java')) {
      return {
        outside: true,
        regency: address.county || address.city || state,
      };
    }
  }

  const regencyCandidates = collectUniqueStrings([
    address.county,
    address.state_district,
    address.city,
  ]);

  if (regencyCandidates.length > 0) {
    const matchesCilacap = regencyCandidates.some((name) =>
      normalizeRegionName(name).includes('cilacap'),
    );
    if (!matchesCilacap) {
      return {
        outside: true,
        regency: regencyCandidates[0],
      };
    }
  }

  return { outside: false, regency: null };
}

function matchCandidateByName<T extends { name: string }>(
  candidates: ReadonlyArray<string>,
  items: ReadonlyArray<T>,
): T | null {
  if (candidates.length === 0 || items.length === 0) return null;

  const indexed = items.map((item) => ({
    item,
    norm: normalizeRegionName(item.name),
    compact: compactRegionName(item.name),
  }));

  // Pass 1: exact normalized match
  for (const candidate of candidates) {
    const norm = normalizeRegionName(candidate);
    if (!norm) continue;
    const hit = indexed.find((entry) => entry.norm === norm);
    if (hit) return hit.item;
  }

  // Pass 2: spaceless match (e.g., "Widara Payung" <-> "Widarapayung", "Ujung Alang" <-> "Ujungalang")
  for (const candidate of candidates) {
    const compact = compactRegionName(candidate);
    if (compact.length < 3) continue;
    const hit = indexed.find((entry) => entry.compact === compact);
    if (hit) return hit.item;
  }

  // Pass 3: containment match (e.g., "Widarapayung" <-> "Widarapayung Kulon")
  for (const candidate of candidates) {
    const compact = compactRegionName(candidate);
    if (compact.length < 4) continue;
    const matches = indexed.filter(
      (entry) =>
        entry.compact.length >= 4 &&
        (entry.compact.includes(compact) || compact.includes(entry.compact)),
    );
    if (matches.length === 1) {
      return matches[0].item;
    }
  }

  return null;
}

/**
 * Matches a Nominatim address payload against Pastara's master `districts` and `villages`,
 * rejecting addresses outside Kabupaten Cilacap before any nearest-district fallback.
 */
export function matchRegionFromAddress(
  address: ReverseGeocodeAddress | null,
  districts: ReadonlyArray<District>,
  villages: ReadonlyArray<Village>,
  fallbackCoords?: { lat: number; lng: number },
): ResolvedRegionResult {
  const villageCandidates = address
    ? collectUniqueStrings([
        address.village,
        address.suburb,
        address.hamlet,
        address.neighbourhood,
        address.quarter,
        address.town,
      ])
    : [];

  const detectedAreaLabel = villageCandidates[0] ?? null;
  const detectedRoad = address?.road?.trim() || null;

  // Guard 1: Coordinate outside official Cilacap polygon (deterministic offline check)
  if (fallbackCoords && !isWithinCilacapBounds(fallbackCoords.lat, fallbackCoords.lng)) {
    const adminCheck = address ? isAddressOutsideCilacap(address) : { outside: true, regency: null };
    return {
      district: null,
      village: null,
      districtMatchedBy: 'none',
      villageMatchedBy: 'none',
      detectedAreaLabel,
      detectedRoad,
      isOutsideCilacap: true,
      detectedRegency: adminCheck.regency,
    };
  }

  // Guard 2: Reverse-geocoded administrative address explicitly outside Kabupaten Cilacap
  if (address) {
    const adminCheck = isAddressOutsideCilacap(address);
    if (adminCheck.outside) {
      return {
        district: null,
        village: null,
        districtMatchedBy: 'none',
        villageMatchedBy: 'none',
        detectedAreaLabel,
        detectedRoad,
        isOutsideCilacap: true,
        detectedRegency: adminCheck.regency,
      };
    }
  }

  const districtCandidates = address
    ? collectUniqueStrings([
        address.city_district,
        address.municipality,
        address.district,
        address.suburb,
        address.town,
        address.county,
        address.city,
      ])
    : [];

  let matchedDistrict = matchCandidateByName(districtCandidates, districts);
  let districtMatchedBy: ResolvedRegionResult['districtMatchedBy'] = matchedDistrict
    ? 'geocode'
    : 'none';

  let matchedVillage: Village | null = null;
  let villageMatchedBy: ResolvedRegionResult['villageMatchedBy'] = 'none';

  // If OSM did not explicitly include the Kecamatan name, try inferring Kecamatan from the Desa/Kelurahan name
  if (!matchedDistrict && villageCandidates.length > 0) {
    const inferredVillage = matchCandidateByName(villageCandidates, villages);
    if (inferredVillage) {
      matchedVillage = inferredVillage;
      villageMatchedBy = 'geocode';
      matchedDistrict = districts.find((d) => d.id === inferredVillage.districtId) ?? null;
      if (matchedDistrict) {
        districtMatchedBy = 'geocode';
      }
    }
  }

  // Offline / unmapped fallback (only runs when point is confirmed inside Kabupaten Cilacap)
  if (!matchedDistrict && fallbackCoords) {
    matchedDistrict = findNearestDistrict(fallbackCoords.lat, fallbackCoords.lng, districts);
    if (matchedDistrict) {
      districtMatchedBy = 'nearest';
    }
  }

  if (matchedDistrict) {
    const districtVillages = villages.filter((v) => v.districtId === matchedDistrict.id);

    if (!matchedVillage || matchedVillage.districtId !== matchedDistrict.id) {
      const villageHit = matchCandidateByName(villageCandidates, districtVillages);
      if (villageHit) {
        matchedVillage = villageHit;
        villageMatchedBy = 'geocode';
      } else if (districtVillages.length > 0) {
        matchedVillage = districtVillages[0];
        villageMatchedBy = 'fallback_first';
      } else {
        matchedVillage = null;
        villageMatchedBy = 'none';
      }
    }
  }

  return {
    district: matchedDistrict,
    village: matchedVillage,
    districtMatchedBy,
    villageMatchedBy,
    detectedAreaLabel,
    detectedRoad,
    isOutsideCilacap: false,
    detectedRegency: null,
  };
}

/**
 * Reverse geocodes a coordinate via OpenStreetMap Nominatim with an in-memory cache
 * and a strict 6s timeout. Returns null gracefully if offline, timed out, or rate-limited.
 */
export async function reverseGeocodeCilacap(
  lat: number,
  lng: number,
  externalSignal?: AbortSignal,
): Promise<ReverseGeocodeAddress | null> {
  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) ?? null;
  }

  if (typeof fetch !== 'function') return null;

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) return null;
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timeoutId =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), 6000)
      : null;

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      zoom: '16',
      addressdetails: '1',
      'accept-language': 'id',
    });

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      },
    );

    if (!response.ok) return null;

    const payload = (await response.json()) as { address?: ReverseGeocodeAddress };
    const address = payload?.address ?? null;

    if (geocodeCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = geocodeCache.keys().next().value;
      if (oldestKey !== undefined) {
        geocodeCache.delete(oldestKey);
      }
    }
    geocodeCache.set(cacheKey, address);

    return address;
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Resolves the matching Kecamatan and Desa/Kelurahan for a coordinate in Kabupaten Cilacap:
 * 1. Deterministic offline polygon guard (`isWithinCilacapBounds`).
 * 2. Cached OSM Nominatim reverse geocoding + administrative county/state guard.
 * 3. Offline Haversine nearest-district fallback (only when inside Cilacap).
 */
export async function resolveRegionFromCoordinates(
  lat: number,
  lng: number,
  districts: ReadonlyArray<District>,
  villages: ReadonlyArray<Village>,
  signal?: AbortSignal,
): Promise<ResolvedRegionResult> {
  if (!isWithinCilacapBounds(lat, lng)) {
    return {
      district: null,
      village: null,
      districtMatchedBy: 'none',
      villageMatchedBy: 'none',
      detectedAreaLabel: null,
      detectedRoad: null,
      isOutsideCilacap: true,
      detectedRegency: null,
    };
  }

  const address = await reverseGeocodeCilacap(lat, lng, signal);
  return matchRegionFromAddress(address, districts, villages, { lat, lng });
}
