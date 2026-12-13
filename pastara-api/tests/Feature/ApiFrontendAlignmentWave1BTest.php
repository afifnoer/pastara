<?php

declare(strict_types=1);

use App\Enums\IssueType;
use App\Enums\ReportStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\District;
use App\Models\OpdUnit;
use App\Models\Report;
use App\Models\User;
use Database\Seeders\CilacapSimulationSeeder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

afterEach(function (): void {
    Model::preventLazyLoading(false);
});

it('BE-ALIGN-01: returns district coordinates and category short_name in reference-data, admin endpoints, and dashboard overview', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();
    $dpupr = OpdUnit::where('code', 'DPUPR')->firstOrFail();

    // 1. Public reference-data exposes short_name on categories & latitude/longitude on districts
    $refRes = $this->getJson('/api/v1/public/reference-data');
    $refRes->assertStatus(200)
        ->assertJsonPath('success', true);

    $cat01 = collect($refRes->json('data.categories'))->firstWhere('code', 'CAT-01');
    expect($cat01)->not->toBeNull()
        ->and($cat01['short_name'])->toBe('Jalan & Jembatan');

    $cilacapTengah = collect($refRes->json('data.districts'))->firstWhere('name', 'Cilacap Tengah');
    expect($cilacapTengah)->not->toBeNull()
        ->and((float) $cilacapTengah['latitude'])->toBe(-7.7165)
        ->and((float) $cilacapTengah['longitude'])->toBe(109.0154);

    // 2. Super Admin can create & update category short_name
    $createdCat = $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/categories', [
            'name' => 'Fasilitas Olahraga Umum',
            'short_name' => 'Olahraga Umum',
            'default_opd_unit_id' => $dpupr->id,
            'default_sla_hours' => 48,
            'issue_type' => IssueType::POINT->value,
            'duplicate_radius_m' => 150,
            'geotag_tolerance_m' => 100,
        ]);
    $createdCat->assertStatus(201)
        ->assertJsonPath('data.short_name', 'Olahraga Umum');

    $catId = $createdCat->json('data.id');
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/categories/{$catId}", [
            'short_name' => 'Sarana Olahraga',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.short_name', 'Sarana Olahraga');

    // 3. Super Admin can create & update district with coordinates (rejects out-of-bounds)
    $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/locations', [
            'type' => 'district',
            'code' => '33.01.98',
            'name' => 'Kecamatan Uji Luar',
            'latitude' => -6.1,
            'longitude' => 106.8,
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['latitude', 'longitude']]]);

    $createdDist = $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/locations', [
            'type' => 'district',
            'code' => '33.01.99',
            'name' => 'Kecamatan Uji Baru',
            'latitude' => -7.62,
            'longitude' => 109.05,
        ]);
    $createdDist->assertStatus(201)
        ->assertJsonPath('data.latitude', -7.62)
        ->assertJsonPath('data.longitude', 109.05);

    // Ajibarang (Banyumas) falls inside the rectangular bounding box but outside Cilacap polygon -> 422
    $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/locations', [
            'type' => 'district',
            'code' => '33.01.98',
            'name' => 'Luar Cilacap',
            'latitude' => -7.4087,
            'longitude' => 109.0801,
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['latitude']]]);

    $citizen = User::where('role', UserRole::WARGA)->firstOrFail();
    $categoryId = (int) Category::firstOrFail()->id;
    $this->actingAs($citizen, 'sanctum')
        ->getJson("/api/v1/reports/nearby?category_id={$categoryId}&latitude=-7.4087&longitude=109.0801")
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['latitude']]]);

    $distId = $createdDist->json('data.id');
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/locations/district/{$distId}", [
            'latitude' => -7.6,
            'longitude' => 109.1,
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.latitude', -7.6)
        ->assertJsonPath('data.longitude', 109.1);

    // 4. Dashboard overview by_category includes short_name
    $overviewRes = $this->actingAs($superAdmin, 'sanctum')
        ->getJson('/api/v1/dashboard/overview');
    $overviewRes->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                'by_category' => [
                    '*' => ['category_id', 'code', 'name', 'short_name', 'count'],
                ],
            ],
        ]);
});

it('BE-ALIGN-02: exposes avg_compliance_score and sort param on public and inspectorate scorecards', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    $resDesc = $this->getJson('/api/v1/public/scorecard?sort=compliance_desc');
    $resDesc->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                'summary' => ['avg_compliance_score'],
                'opd_scorecard',
            ],
        ]);

    expect($resDesc->json('data.summary.avg_compliance_score'))->toBeNumeric();

    $scores = collect($resDesc->json('data.opd_scorecard'))
        ->pluck('compliance_score')
        ->filter(static fn (mixed $s): bool => $s !== null)
        ->values()
        ->all();
    $sorted = $scores;
    rsort($sorted);
    expect($scores)->toBe($sorted);

    $auditor = User::where('role', UserRole::INSPEKTORAT->value)->firstOrFail();
    $this->actingAs($auditor, 'sanctum')
        ->getJson('/api/v1/inspectorate/scorecard')
        ->assertStatus(200)
        ->assertJsonStructure(['data' => ['summary' => ['avg_compliance_score']]]);
});

it('BE-ALIGN-03 and BE-ALIGN-06: supports has_after_photo, before/after card URLs, status_group, and flexible per_page', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    // 1. has_after_photo=true & per_page=3 returns cards with both BEFORE and AFTER photo URLs
    $heroRes = $this->getJson('/api/v1/public/reports?has_after_photo=true&per_page=3');
    $heroRes->assertStatus(200)
        ->assertJsonPath('meta.per_page', 3);
    expect($heroRes->json('data'))->not->toBeEmpty();
    foreach ($heroRes->json('data') as $card) {
        expect($card['has_before_after_photos'])->toBeTrue()
            ->and($card['before_photo_url'])->not->toBeNull()
            ->and($card['after_photo_url'])->not->toBeNull()
            ->and($card['after_thumbnail_url'])->not->toBeNull();
    }

    // 2. status_group=done returns only DONE statuses
    $doneRes = $this->getJson('/api/v1/public/reports?status_group=done&per_page=10');
    $doneRes->assertStatus(200)
        ->assertJsonPath('meta.per_page', 10);
    $doneStatuses = ReportStatus::statusesForGroup('done');
    foreach ($doneRes->json('data') as $item) {
        expect($doneStatuses)->toContain($item['status']);
    }

    // 2b. status_group=active returns only non-final statuses on reports and map-markers (/peta default)
    $activeStatuses = ReportStatus::statusesForGroup('active');
    $activeReportsRes = $this->getJson('/api/v1/public/reports?status_group=active&sort=latest&page=1&per_page=20');
    $activeReportsRes->assertStatus(200);
    expect($activeReportsRes->json('data'))->not->toBeEmpty();
    foreach ($activeReportsRes->json('data') as $item) {
        expect($activeStatuses)->toContain($item['status']);
    }

    $activeMarkersRes = $this->getJson('/api/v1/public/map-markers?status_group=active');
    $activeMarkersRes->assertStatus(200);
    expect($activeMarkersRes->json('data'))->not->toBeEmpty();
    foreach ($activeMarkersRes->json('data') as $marker) {
        expect($activeStatuses)->toContain($marker['status']);
    }

    // 3. status_group on map-markers & admin/reports & citizen/reports
    $this->getJson('/api/v1/public/map-markers?status_group=budget')->assertStatus(200);

    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();
    $this->actingAs($superAdmin, 'sanctum')
        ->getJson('/api/v1/admin/reports?status_group=disputed&per_page=10')
        ->assertStatus(200)
        ->assertJsonPath('meta.per_page', 10);

    // 4. per_page > 50 rejected with 422
    $this->getJson('/api/v1/public/reports?per_page=51')
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['per_page']]]);
});

it('BE-ALIGN-04: enriches BaseReportResource with permissions, document_proof_name, attachment_name, and actor_label without lazy loading', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    // 1. APBD report has document_proof_name, estimated_budget_numeric, milestone attachment_name & actor_label
    $apbdDetail = $this->getJson('/api/v1/public/reports/PST-SADA2027');
    $apbdDetail->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                'is_own_report',
                'permissions' => ['can_upvote', 'can_sign_off', 'can_rate'],
                'category' => ['short_name'],
                'budget_schedule' => [
                    'estimated_budget_numeric',
                    'document_proof_name',
                    'milestones' => [
                        '*' => ['attachment_name', 'actor_label'],
                    ],
                ],
                'audit_timeline' => [
                    '*' => ['actor_label'],
                ],
            ],
        ]);
    expect($apbdDetail->json('data.budget_schedule.document_proof_name'))->toBe('rka-dpupr-sadabumi-2027.pdf');

    // 2. Secret ticket tracked via valid secret_token sets permissions.can_sign_off accurately
    $secretReport = Report::where('is_secret', true)->firstOrFail();
    $plainToken = 'TKN-PERM-9999';
    $secretReport->update([
        'status' => ReportStatus::PENDING_CITIZEN_SIGN_OFF,
        'secret_token_hash' => Report::hashSecretToken($plainToken),
        'signoff_started_at' => now('UTC')->subHour(),
        'signoff_deadline_at' => now('UTC')->addHours(71),
    ]);

    $trackRes = $this->postJson('/api/v1/public/track', [
        'ticket_code' => $secretReport->ticket_code,
        'secret_token' => $plainToken,
    ]);
    $trackRes->assertStatus(200)
        ->assertJsonPath('data.report.permissions.can_sign_off', true)
        ->assertJsonPath('data.report.permissions.can_upvote', false);
});

it('BE-ALIGN-05 and BE-ALIGN-07: enforces Indonesian phone regex on Admin User endpoints and includes storage/* in CORS paths', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();
    $dpupr = OpdUnit::where('code', 'DPUPR')->firstOrFail();
    $officer = User::where('role', UserRole::PETUGAS->value)->firstOrFail();

    // Invalid phone rejected on create & update -> 422
    $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/users', [
            'name' => 'Petugas Nomor Salah',
            'email' => 'bad.phone@pastara.id',
            'phone' => '12345-abc',
            'password' => 'Pastara2027',
            'role' => 'PETUGAS',
            'opd_unit_id' => $dpupr->id,
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['phone']]]);

    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/users/{$officer->id}", [
            'phone' => '021-555555',
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['phone']]]);

    // Valid Indonesian phone accepted -> 200
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/users/{$officer->id}", [
            'phone' => '+6281234567890',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.phone', '+6281234567890');

    // BE-ALIGN-07: CORS paths include storage/*
    expect(config('cors.paths'))->toContain('api/*')
        ->and(config('cors.paths'))->toContain('storage/*');
});
