import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_DISTRICTS, DEFAULT_VILLAGES } from '@/config/regions';
import {
  compactRegionName,
  findNearestDistrict,
  formatAccuracyMeters,
  matchRegionFromAddress,
  normalizeRegionName,
  resolveRegionFromCoordinates,
} from '@/lib/locationResolver';

describe('locationResolver', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes Indonesian administrative prefixes and whitespace variants', () => {
    expect(normalizeRegionName('Kec. Cilacap Tengah')).toBe('cilacap tengah');
    expect(normalizeRegionName('Kecamatan Majenang')).toBe('majenang');
    expect(normalizeRegionName('Kelurahan Sidanegara')).toBe('sidanegara');
    expect(normalizeRegionName('Desa Widara Payung')).toBe('widara payung');
    expect(compactRegionName('Desa Widara Payung')).toBe('widarapayung');
    expect(formatAccuracyMeters(42.4)).toBe('±42 m');
    expect(formatAccuracyMeters(1850)).toBe('±1,9 km');
  });

  it('matches both Kecamatan and Desa/Kelurahan from Nominatim address payload', () => {
    const result = matchRegionFromAddress(
      {
        municipality: 'Kecamatan Majenang',
        village: 'Sadabumi',
        county: 'Kabupaten Cilacap',
        road: 'Jalan Raya Sadabumi',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
      { lat: -7.2995, lng: 108.7634 },
    );

    expect(result.district?.id).toBe('kec-majenang');
    expect(result.village?.id).toBe('des-sadabumi');
    expect(result.districtMatchedBy).toBe('geocode');
    expect(result.villageMatchedBy).toBe('geocode');
    expect(result.detectedRoad).toBe('Jalan Raya Sadabumi');
  });

  it('infers Kecamatan from Desa/Kelurahan name when OSM omits the Kecamatan field', () => {
    const result = matchRegionFromAddress(
      {
        suburb: 'Kelurahan Donan',
        county: 'Kabupaten Cilacap',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.district?.id).toBe('kec-cilacap-tengah');
    expect(result.village?.id).toBe('kel-donan');
    expect(result.districtMatchedBy).toBe('geocode');
    expect(result.villageMatchedBy).toBe('geocode');
  });

  it('handles spaceless/partial village names like Widara Payung -> Desa Widarapayung Kulon', () => {
    const result = matchRegionFromAddress(
      {
        municipality: 'Binangun',
        village: 'Widara Payung',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.district?.id).toBe('kec-binangun');
    expect(result.village?.id).toBe('des-widarapayung');
    expect(result.villageMatchedBy).toBe('geocode');
  });

  it('selects matched Kecamatan and falls back to first village with transparent detectedAreaLabel when OSM village is not yet in master data', () => {
    const result = matchRegionFromAddress(
      {
        municipality: 'Kroya',
        village: 'Pucung Lor',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.district?.id).toBe('kec-kroya');
    expect(result.districtMatchedBy).toBe('geocode');
    expect(result.village?.districtId).toBe('kec-kroya');
    expect(result.villageMatchedBy).toBe('fallback_first');
    expect(result.detectedAreaLabel).toBe('Pucung Lor');
  });

  it('falls back to Haversine nearest district when reverse geocoding fails or is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));

    const nearest = findNearestDistrict(-7.6328, 109.2471, DEFAULT_DISTRICTS);
    expect(nearest?.id).toBe('kec-kroya');

    const result = await resolveRegionFromCoordinates(
      -7.6328,
      109.2471,
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.district?.id).toBe('kec-kroya');
    expect(result.districtMatchedBy).toBe('nearest');
    expect(result.village?.districtId).toBe('kec-kroya');
    expect(result.villageMatchedBy).toBe('fallback_first');
  });
});
