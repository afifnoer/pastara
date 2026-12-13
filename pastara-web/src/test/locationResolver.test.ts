import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_DISTRICTS, DEFAULT_VILLAGES, isWithinCilacapBounds } from '@/config/regions';
import {
  clearGeocodeCache,
  compactRegionName,
  findNearestDistrict,
  formatAccuracyMeters,
  isAddressOutsideCilacap,
  matchRegionFromAddress,
  normalizeRegionName,
  resolveRegionFromCoordinates,
} from '@/lib/locationResolver';

describe('locationResolver & Cilacap polygon boundary', () => {
  afterEach(() => {
    clearGeocodeCache();
    vi.restoreAllMocks();
  });

  it('accepts all 24 Cilacap districts and rejects neighboring regencies offline via polygon', () => {
    for (const d of DEFAULT_DISTRICTS) {
      expect(isWithinCilacapBounds(d.lat, d.lng)).toBe(true);
    }

    const outsidePoints: Array<[string, number, number]> = [
      ['Ajibarang (Banyumas)', -7.4087, 109.0801],
      ['Purwokerto (Banyumas)', -7.4244, 109.2302],
      ['Wangon (Banyumas)', -7.515, 109.055],
      ['Lumbir (Banyumas)', -7.445, 108.96],
      ['Gumelar (Banyumas)', -7.375, 109.0],
      ['Bumiayu (Brebes)', -7.255, 109.005],
      ['Banjar (Jawa Barat)', -7.37, 108.535],
      ['Pangandaran (Jawa Barat)', -7.685, 108.65],
      ['Gombong (Kebumen)', -7.606, 109.514],
    ];

    for (const [, lat, lng] of outsidePoints) {
      expect(isWithinCilacapBounds(lat, lng)).toBe(false);
    }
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

  it('rejects Ajibarang (Banyumas) without falling back to Karangpucung even when offline', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const offlineResult = await resolveRegionFromCoordinates(
      -7.4087,
      109.0801,
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(offlineResult.isOutsideCilacap).toBe(true);
    expect(offlineResult.district).toBeNull();
    expect(offlineResult.village).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    const adminResult = matchRegionFromAddress(
      {
        county: 'Banyumas',
        state: 'Jawa Tengah',
        country_code: 'id',
        town: 'Ajibarang',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
      { lat: -7.4087, lng: 109.0801 },
    );

    expect(adminResult.isOutsideCilacap).toBe(true);
    expect(adminResult.detectedRegency).toBe('Banyumas');
    expect(adminResult.detectedAreaLabel).toBe('Ajibarang');
    expect(adminResult.district).toBeNull();
    expect(adminResult.village).toBeNull();

    expect(
      isAddressOutsideCilacap({
        county: 'Ciamis',
        state: 'Jawa Barat',
        country_code: 'id',
      }).outside,
    ).toBe(true);
  });

  it('matches both Kecamatan and Desa/Kelurahan from Nominatim address payload', () => {
    const result = matchRegionFromAddress(
      {
        municipality: 'Kecamatan Majenang',
        village: 'Sadabumi',
        county: 'Kabupaten Cilacap',
        state: 'Jawa Tengah',
        country_code: 'id',
        road: 'Jalan Raya Sadabumi',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
      { lat: -7.2995, lng: 108.7634 },
    );

    expect(result.isOutsideCilacap).toBe(false);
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
        state: 'Jawa Tengah',
        country_code: 'id',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.isOutsideCilacap).toBe(false);
    expect(result.district?.id).toBe('kec-cilacap-tengah');
    expect(result.village?.id).toBe('kel-donan');
  });

  it('handles spaceless/partial village names like Widara Payung -> Desa Widarapayung Kulon', () => {
    const result = matchRegionFromAddress(
      {
        municipality: 'Binangun',
        village: 'Widara Payung',
        county: 'Cilacap',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.isOutsideCilacap).toBe(false);
    expect(result.district?.id).toBe('kec-binangun');
    expect(result.village?.id).toBe('des-widarapayung');
    expect(result.villageMatchedBy).toBe('geocode');
  });

  it('selects matched Kecamatan and falls back to first village with detectedAreaLabel when OSM village is not yet in master data', () => {
    const result = matchRegionFromAddress(
      {
        municipality: 'Kroya',
        village: 'Pucung Lor',
        county: 'Cilacap',
      },
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(result.isOutsideCilacap).toBe(false);
    expect(result.district?.id).toBe('kec-kroya');
    expect(result.village?.districtId).toBe('kec-kroya');
    expect(result.villageMatchedBy).toBe('fallback_first');
    expect(result.detectedAreaLabel).toBe('Pucung Lor');
  });

  it('caches Nominatim responses and falls back to Haversine nearest district inside Cilacap when offline', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        address: {
          municipality: 'Kroya',
          village: 'Bajing',
          county: 'Cilacap',
          state: 'Jawa Tengah',
          country_code: 'id',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await resolveRegionFromCoordinates(
      -7.6328,
      109.2471,
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );
    const second = await resolveRegionFromCoordinates(
      -7.63281,
      109.24711,
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(first.district?.id).toBe('kec-kroya');
    expect(first.village?.id).toBe('des-bajing');
    expect(second.village?.id).toBe('des-bajing');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clearGeocodeCache();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));

    const nearest = findNearestDistrict(-7.6328, 109.2471, DEFAULT_DISTRICTS);
    expect(nearest?.id).toBe('kec-kroya');

    const offlineInside = await resolveRegionFromCoordinates(
      -7.6328,
      109.2471,
      DEFAULT_DISTRICTS,
      DEFAULT_VILLAGES,
    );

    expect(offlineInside.isOutsideCilacap).toBe(false);
    expect(offlineInside.district?.id).toBe('kec-kroya');
    expect(offlineInside.districtMatchedBy).toBe('nearest');
  });
});
