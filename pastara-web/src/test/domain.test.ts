import { describe, expect, it } from 'vitest';
import { createInitialSeed } from '@/data/cilacapSeed';
import { buildReportsExcelBytes } from '@/lib/exportReports';
import { findNearbyDuplicates, haversineDistanceMeters } from '@/lib/haversine';
import { maskCitizenName, sanitizePublicText } from '@/lib/piiSanitizer';
import { computeGlobalStats, computeOpdScorecards } from '@/lib/scorecard';
import { assertValidTransition } from '@/lib/stateMachine';
import { PastaraApiError, type OpdUnit, type Report } from '@/types/pastara';

describe('State Machine & Escrow Guard (BR-001, BR-002, TC-F-09, TC-F-10, TC-SEC-01)', () => {
  it('blocks ADMIN_UNIT, PETUGAS, and SUPER_ADMIN from closing tickets directly with HTTP 403', () => {
    for (const role of ['ADMIN_UNIT', 'PETUGAS', 'SUPER_ADMIN'] as const) {
      expect(() => assertValidTransition('IN_PROGRESS', 'VERIFIED_CLOSED', role)).toThrowError(
        PastaraApiError,
      );
      try {
        assertValidTransition('IN_PROGRESS', 'VERIFIED_CLOSED', role);
      } catch (e) {
        expect((e as PastaraApiError).status).toBe(403);
      }
    }
  });

  it('rejects invalid state transition for authorized role with HTTP 409', () => {
    try {
      assertValidTransition('ROUTED_TO_UNIT', 'PENDING_CITIZEN_SIGN_OFF', 'PETUGAS');
      expect.fail('Expected HTTP 409');
    } catch (e) {
      expect((e as PastaraApiError).status).toBe(409);
    }
  });

  it('allows all legal core transitions (TR-04, TR-05, TR-07, TR-08, TR-09, TR-11, TR-12)', () => {
    expect(assertValidTransition('ROUTED_TO_UNIT', 'IN_PROGRESS', 'ADMIN_UNIT').id).toBe('TR-04');
    expect(assertValidTransition('ROUTED_TO_UNIT', 'BUDGET_SCHEDULED', 'ADMIN_UNIT').id).toBe('TR-05');
    expect(assertValidTransition('IN_PROGRESS', 'PENDING_CITIZEN_SIGN_OFF', 'PETUGAS').id).toBe('TR-07');
    expect(assertValidTransition('PENDING_CITIZEN_SIGN_OFF', 'VERIFIED_CLOSED', 'WARGA').id).toBe('TR-08');
    expect(assertValidTransition('PENDING_CITIZEN_SIGN_OFF', 'DISPUTED', 'SECRET_TOKEN').id).toBe('TR-09');
    expect(assertValidTransition('DISPUTED', 'REOPENED_BY_AUDIT', 'INSPEKTORAT').id).toBe('TR-11');
    expect(assertValidTransition('DISPUTED', 'CLOSED_BY_AUDIT', 'INSPEKTORAT').id).toBe('TR-12');
  });
});

describe('Haversine Dynamic Radius Duplicate Scan (FR-010, BR-015, TC-F-05)', () => {
  const seed = createInitialSeed();
  const baseLat = -7.7168;
  const baseLng = 109.0156;

  it('detects POINT duplicate at ~150m within 200m radius, ignores at ~300m or different category', () => {
    // 0.00135 deg lat ≈ 150 m
    const hit150 = findNearbyDuplicates(seed.reports, {
      categoryId: 'cat-02',
      latitude: baseLat + 0.00135,
      longitude: baseLng,
      radiusMeters: 200,
    });
    expect(hit150.length).toBeGreaterThan(0);
    expect(hit150[0].distanceMeters).toBeLessThanOrEqual(200);

    // 0.0027 deg lat ≈ 300 m (> 200 m)
    const miss300 = findNearbyDuplicates(seed.reports, {
      categoryId: 'cat-02',
      latitude: baseLat + 0.0027,
      longitude: baseLng,
      radiusMeters: 200,
    });
    expect(miss300.some((m) => m.report.ticketCode === 'PST-PJU20491')).toBe(false);

    // Different category at 50 m
    const diffCat = findNearbyDuplicates(seed.reports, {
      categoryId: 'cat-03',
      latitude: baseLat + 0.0004,
      longitude: baseLng,
      radiusMeters: 200,
    });
    expect(diffCat.some((m) => m.report.ticketCode === 'PST-PJU20491')).toBe(false);
  });

  it('detects LINEAR duplicate at ~650m within 750m radius and excludes secret reports', () => {
    const sadabumi = seed.reports.find((r) => r.ticketCode === 'PST-SD851313')!;
    // 0.0058 deg lat ≈ 645 m
    const dist = haversineDistanceMeters(
      sadabumi.latitude,
      sadabumi.longitude,
      sadabumi.latitude + 0.0058,
      sadabumi.longitude,
    );
    expect(dist).toBeGreaterThan(600);
    expect(dist).toBeLessThan(750);

    const hit650 = findNearbyDuplicates(seed.reports, {
      categoryId: 'cat-01',
      latitude: sadabumi.latitude + 0.0058,
      longitude: sadabumi.longitude,
      radiusMeters: 750,
    });
    expect(hit650.some((m) => m.report.ticketCode === 'PST-SD851313')).toBe(true);

    // Secret ticket Purwodadi MUST NEVER show up in nearby scan (BR-026)
    const secret = seed.reports.find((r) => r.ticketCode === 'PST-PRD17943')!;
    const secretScan = findNearbyDuplicates(seed.reports, {
      categoryId: secret.categoryId,
      latitude: secret.latitude,
      longitude: secret.longitude,
      radiusMeters: 200,
    });
    expect(secretScan.some((m) => m.report.isSecret)).toBe(false);
  });
});

describe('PII Auto-Sanitizer (FR-013, BR-027, TC-F-07)', () => {
  it('redacts 16-digit NIK and 08 / +628 / 628 Indonesian mobile numbers', () => {
    const raw =
      'Saya pemegang NIK 3301123456789012 bisa dihubungi di 081234567890 atau +6285678901234 dan 6281122334455.';
    const clean = sanitizePublicText(raw);
    expect(clean).toContain('[NIK DISENSOR]');
    expect(clean).not.toContain('3301123456789012');
    expect(clean).not.toContain('081234567890');
    expect(clean).not.toContain('+6285678901234');
    expect(clean).not.toContain('6281122334455');
    expect(maskCitizenName('Budi Santoso')).toBe('B***i S.');
  });
});

describe('Honest OPD Scorecard Formula (Bab 4.7, BR-014, TC-F-16)', () => {
  it('never counts BUDGET_SCHEDULED as physically resolved and calculates weighted score accurately', () => {
    const seed = createInitialSeed();
    expect(seed.reports.length).toBeGreaterThanOrEqual(50);

    const stats = computeGlobalStats(seed.reports);
    expect(stats.budgetScheduled).toBeGreaterThan(0);

    const testUnit: OpdUnit = {
      id: 'u-test',
      code: 'TEST',
      name: 'Unit Uji',
      level: 'OPD',
      isActive: true,
    };
    const base = seed.reports[0];
    const mk = (id: string, patch: Partial<Report>): Report => ({
      ...base,
      id,
      ticketCode: `PST-T${id}`,
      opdUnitId: 'u-test',
      photos: [],
      disputes: [],
      rating: null,
      ...patch,
    });

    // 2 VERIFIED_CLOSED on time, 1 BUDGET_SCHEDULED, 1 REJECTED
    // Valid = 3; SLA = 2/2 = 100%; Physical = 2/3 = 66.7%; Dispute = 0/2 = 0%
    // Score = 0.5*100 + 0.3*66.7 + 0.2*(100-0) = 50 + 20.01 + 20 = 90.0
    const dataset: Report[] = [
      mk('1', { status: 'VERIFIED_CLOSED', isLate: false, slaStartedAt: base.createdAt }),
      mk('2', { status: 'VERIFIED_CLOSED', isLate: false, slaStartedAt: base.createdAt }),
      mk('3', { status: 'BUDGET_SCHEDULED', isLate: false, slaStartedAt: null }),
      mk('4', { status: 'REJECTED', isLate: false, slaStartedAt: null }),
    ];

    const [row] = computeOpdScorecards([testUnit], dataset, []);
    expect(row.validTickets).toBe(3);
    expect(row.budgetScheduledCount).toBe(1);
    expect(row.verifiedPhysicalCount).toBe(2);
    expect(row.slaComplianceRate).toBe(100);
    expect(row.physicalResolutionRate).toBe(66.7);
    expect(row.disputeRate).toBe(0);
    expect(row.complianceScore).toBe(90);
  });
});

describe('Styled Excel (.xlsx) Report Exporter', () => {
  it('builds valid multi-sheet OpenXML .xlsx workbook with styling, formulas, and summary sheet', () => {
    const seed = createInitialSeed();
    const bytes = buildReportsExcelBytes({
      reports: seed.reports.slice(0, 8),
      categories: seed.categories,
      districts: seed.districts,
      villages: seed.villages,
      units: seed.units,
      activeStatusGroup: 'ALL',
      exportedAt: new Date('2026-12-08T07:30:00Z'),
    });

    // Valid ZIP header signature (PK\x03\x04)
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // Since entries use STORE mode, inspect embedded OpenXML entries directly
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('xl/styles.xml');
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('xl/worksheets/sheet2.xml');
    expect(text).toContain('Daftar Laporan');
    expect(text).toContain('Ringkasan');
    expect(text).toContain('FF112B44');
    expect(text).toContain('FF077A57');
    expect(text).toContain('COUNTA(B9:B16)');
    expect(text).toContain('autoFilter');
  });
});
