<?php

declare(strict_types=1);

use App\Enums\AuditActionType;
use App\Enums\IssueType;
use App\Enums\ReportStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\District;
use App\Models\OpdUnit;
use App\Models\Report;
use App\Models\ReportUpvote;
use App\Models\User;
use App\Models\Village;
use Database\Seeders\CilacapSimulationSeeder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

afterEach(function (): void {
    Model::preventLazyLoading(false);
});

it('fixes BUG-01 and BUG-02: enforces DB column max lengths on Admin User and Location requests', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();
    $dpupr = OpdUnit::where('code', 'DPUPR')->firstOrFail();
    $targetOfficer = User::where('role', UserRole::PETUGAS->value)->firstOrFail();
    $district = District::query()->firstOrFail();
    $village = Village::query()->firstOrFail();

    // BUG-01: StoreUserRequest name > 100 and phone > 25 -> 422 (not 500)
    $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/users', [
            'name' => str_repeat('A', 101),
            'email' => 'overflow.user@pastara.id',
            'phone' => str_repeat('8', 26),
            'password' => 'Pastara2027',
            'role' => 'PETUGAS',
            'opd_unit_id' => $dpupr->id,
        ])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['fields' => ['name', 'phone']]]);

    // BUG-01: UpdateUserRequest name > 100 and phone > 25 -> 422
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/users/{$targetOfficer->id}", [
            'name' => str_repeat('B', 101),
            'phone' => str_repeat('9', 26),
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['name', 'phone']]]);

    // BUG-02: StoreLocationRequest & UpdateLocationRequest name > 100 -> 422
    $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/locations', [
            'type' => 'district',
            'code' => 'KEC-OVF',
            'name' => str_repeat('C', 101),
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['name']]]);

    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/locations/district/{$district->id}", [
            'name' => str_repeat('D', 101),
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['name']]]);

    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/locations/village/{$village->id}", [
            'name' => str_repeat('E', 101),
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['name']]]);
});

it('fixes BUG-03: resolves ticket_code and secret_token case-insensitively on sign-off and rating endpoints', function (): void {
    $this->seed(CilacapSimulationSeeder::class);

    $secretReport = Report::where('is_secret', true)->firstOrFail();
    $plainToken = 'TKN-ABCD-1234';
    $secretReport->update([
        'status' => ReportStatus::PENDING_CITIZEN_SIGN_OFF,
        'secret_token_hash' => Report::hashSecretToken($plainToken),
        'signoff_started_at' => now('UTC')->subHours(2),
        'signoff_deadline_at' => now('UTC')->addHours(70),
    ]);

    $lowercaseCode = strtolower($secretReport->ticket_code);
    $lowercaseToken = '  tkn-abcd-1234  ';

    // Approve sign-off with lowercase ticket_code and lowercase secret_token
    $this->postJson("/api/v1/reports/{$lowercaseCode}/sign-off/approve", [
        'secret_token' => $lowercaseToken,
    ])
        ->assertStatus(200)
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.status', ReportStatus::VERIFIED_CLOSED->value);

    // Rate with lowercase ticket_code and lowercase secret_token
    $this->postJson("/api/v1/reports/{$lowercaseCode}/rating", [
        'speed_score' => 5,
        'physical_quality_score' => 4,
        'comment' => 'Sangat responsif',
        'secret_token' => $lowercaseToken,
    ])
        ->assertStatus(201)
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.speed_score', 5);
});

it('fixes BUG-04 and BUG-05: blocks reassigning unit for busy officer and blocks null default_opd_unit_id for non-village category', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();
    $dpupr = OpdUnit::where('code', 'DPUPR')->firstOrFail();
    $otherUnit = OpdUnit::where('code', '!=', 'DPUPR')->where('is_active', true)->firstOrFail();

    $activeTask = Report::query()
        ->whereIn('status', [ReportStatus::IN_PROGRESS->value, ReportStatus::REOPENED_BY_AUDIT->value])
        ->whereNotNull('assigned_officer_id')
        ->firstOrFail();

    $busyOfficer = User::findOrFail($activeTask->assigned_officer_id);
    $differentUnit = OpdUnit::where('id', '!=', $busyOfficer->opd_unit_id)->where('is_active', true)->firstOrFail();

    // BUG-04: moving busy PETUGAS to another unit -> 409 INVALID_STATE_TRANSITION
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/users/{$busyOfficer->id}", [
            'opd_unit_id' => $differentUnit->id,
        ])
        ->assertStatus(409)
        ->assertJsonPath('error.code', 'INVALID_STATE_TRANSITION');

    // BUG-05: setting default_opd_unit_id = null on non-district category -> 422
    $nonDistrictCat = Category::where('route_by_district', false)->firstOrFail();
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/categories/{$nonDistrictCat->id}", [
            'default_opd_unit_id' => null,
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['default_opd_unit_id']]]);

    // Sanity: setting valid active unit still succeeds
    $this->actingAs($superAdmin, 'sanctum')
        ->patchJson("/api/v1/admin/categories/{$nonDistrictCat->id}", [
            'default_opd_unit_id' => $otherUnit->id,
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.default_opd_unit_id', $otherUnit->id);
});

it('supports NEW-01: unified authenticated GET /api/v1/reports/{ticket_code} with strict role isolation and secret privacy', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    $secretReport = Report::where('is_secret', true)->firstOrFail();
    $owner = User::findOrFail($secretReport->reporter_id);
    $otherWarga = User::where('role', UserRole::WARGA->value)->where('id', '!=', $owner->id)->firstOrFail();
    $sameUnitAdmin = User::where('role', UserRole::ADMIN_UNIT->value)->where('opd_unit_id', $secretReport->opd_unit_id)->first();
    $otherUnitAdmin = User::where('role', UserRole::ADMIN_UNIT->value)->where('opd_unit_id', '!=', $secretReport->opd_unit_id)->firstOrFail();
    $auditor = User::where('role', UserRole::INSPEKTORAT->value)->firstOrFail();
    $superAdmin = User::where('role', UserRole::SUPER_ADMIN->value)->firstOrFail();

    // Unauthenticated -> 401
    $this->getJson("/api/v1/reports/{$secretReport->ticket_code}")->assertStatus(401);

    // Owner WARGA can view own secret report (even with lowercase code) and sees own identity
    $this->actingAs($owner, 'sanctum')
        ->getJson('/api/v1/reports/'.strtolower($secretReport->ticket_code))
        ->assertStatus(200)
        ->assertJsonPath('data.ticket_code', $secretReport->ticket_code)
        ->assertJsonPath('data.reporter.email', $owner->email);

    // Other WARGA cannot view secret report -> 404
    $this->actingAs($otherWarga, 'sanctum')
        ->getJson("/api/v1/reports/{$secretReport->ticket_code}")
        ->assertStatus(404);

    // Other ADMIN_UNIT cannot view -> 404
    $this->actingAs($otherUnitAdmin, 'sanctum')
        ->getJson("/api/v1/reports/{$secretReport->ticket_code}")
        ->assertStatus(404);

    // Same-unit ADMIN_UNIT (if seeded) sees report with masked reporter
    if ($sameUnitAdmin !== null) {
        $this->actingAs($sameUnitAdmin, 'sanctum')
            ->getJson("/api/v1/reports/{$secretReport->ticket_code}")
            ->assertStatus(200)
            ->assertJsonPath('data.reporter.name', 'Pelapor Rahasia');
    }

    // INSPEKTORAT sees full reporter identity (Hukum 4)
    $this->actingAs($auditor, 'sanctum')
        ->getJson("/api/v1/reports/{$secretReport->ticket_code}")
        ->assertStatus(200)
        ->assertJsonPath('data.reporter.email', $owner->email);

    // SUPER_ADMIN sees report read-only with secret reporter masked
    $this->actingAs($superAdmin, 'sanctum')
        ->getJson("/api/v1/reports/{$secretReport->ticket_code}")
        ->assertStatus(200)
        ->assertJsonPath('data.reporter.name', 'Pelapor Rahasia');

    // Static /reports/nearby is not shadowed by /reports/{ticket_code}
    $cat = Category::query()->firstOrFail();
    $this->actingAs($owner, 'sanctum')
        ->getJson("/api/v1/reports/nearby?category_id={$cat->id}&latitude=-7.7188&longitude=109.0154")
        ->assertStatus(200)
        ->assertJsonStructure(['data' => ['radius_m', 'matches']]);
});

it('supports NEW-02 and NEW-03: Super Admin can create categories and browse read-only admin reports', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();
    $warga = User::where('role', UserRole::WARGA->value)->firstOrFail();
    $dpupr = OpdUnit::where('code', 'DPUPR')->firstOrFail();

    // Non-Super Admin rejected 403
    $this->actingAs($warga, 'sanctum')
        ->postJson('/api/v1/admin/categories', [])
        ->assertStatus(403);
    $this->actingAs($warga, 'sanctum')
        ->getJson('/api/v1/admin/reports')
        ->assertStatus(403);

    // NEW-02: Create category without default_opd_unit_id when route_by_district=false -> 422
    $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/categories', [
            'name' => 'Taman Kota',
            'route_by_district' => false,
            'default_sla_hours' => 48,
            'issue_type' => IssueType::POINT->value,
            'duplicate_radius_m' => 150,
            'geotag_tolerance_m' => 100,
        ])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['default_opd_unit_id']]]);

    // NEW-02: Create category validly -> 201 + auto code + audit log
    $createCatRes = $this->actingAs($superAdmin, 'sanctum')
        ->postJson('/api/v1/admin/categories', [
            'name' => 'Fasilitas Taman & RTH',
            'description' => 'Kerusakan bangku dan lampu taman.',
            'default_opd_unit_id' => $dpupr->id,
            'default_sla_hours' => 48,
            'issue_type' => IssueType::POINT->value,
            'duplicate_radius_m' => 150,
            'geotag_tolerance_m' => 100,
            'recommend_secret' => false,
        ]);

    $createCatRes->assertStatus(201)
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.name', 'Fasilitas Taman & RTH')
        ->assertJsonPath('data.default_opd_unit_id', $dpupr->id);
    expect($createCatRes->json('data.code'))->toMatch('/^CAT-\d{2,}$/');

    $audit = AuditLog::where('action_type', AuditActionType::CATEGORY_UPDATED->value)
        ->where('actor_user_id', $superAdmin->id)
        ->latest('id')
        ->first();
    expect($audit)->not->toBeNull();

    // NEW-03: GET /api/v1/admin/reports includes secret reports without reporter PII
    $secretReport = Report::where('is_secret', true)->firstOrFail();
    $adminReportsRes = $this->actingAs($superAdmin, 'sanctum')
        ->getJson("/api/v1/admin/reports?q={$secretReport->ticket_code}");

    $adminReportsRes->assertStatus(200)
        ->assertJsonPath('success', true)
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.ticket_code', $secretReport->ticket_code)
        ->assertJsonPath('data.0.is_secret', true);
    expect($adminReportsRes->json('data.0'))->not->toHaveKey('reporter');
});

it('supports NEW-04: unified role-scoped GET /api/v1/dashboard/overview', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Model::preventLazyLoading(true);

    $adminDpupr = User::where('email', 'admin.dpupr@pastara.id')->firstOrFail();
    $superAdmin = User::where('email', 'superadmin@pastara.id')->firstOrFail();

    $unitCount = Report::where('opd_unit_id', $adminDpupr->opd_unit_id)->count();
    $totalCount = Report::query()->count();

    $unitRes = $this->actingAs($adminDpupr, 'sanctum')
        ->getJson('/api/v1/dashboard/overview?days=10');

    $unitRes->assertStatus(200)
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.scope', UserRole::ADMIN_UNIT->value)
        ->assertJsonPath('data.total_reports', $unitCount)
        ->assertJsonStructure([
            'data' => [
                'scope',
                'total_reports',
                'kpi_groups' => ['not_started', 'in_progress', 'waiting_confirm_or_disputed', 'budget_scheduled', 'done', 'rejected'],
                'counts_by_status',
                'daily_trend',
                'by_category',
                'map_points',
            ],
        ]);
    expect($unitRes->json('data.daily_trend'))->toHaveCount(10);

    $globalRes = $this->actingAs($superAdmin, 'sanctum')
        ->getJson('/api/v1/dashboard/overview?days=7');
    $globalRes->assertStatus(200)
        ->assertJsonPath('data.scope', UserRole::SUPER_ADMIN->value)
        ->assertJsonPath('data.total_reports', $totalCount);
    expect($globalRes->json('data.daily_trend'))->toHaveCount(7);
});

it('supports ENH-01, ENH-02, ENH-03, and ENH-05: has_upvoted, scorecard breakdown, internal search q, and optional title auto-generation', function (): void {
    $this->seed(CilacapSimulationSeeder::class);
    Storage::fake('public');
    Model::preventLazyLoading(true);

    $warga = User::where('email', 'warga.demo@pastara.id')->firstOrFail();
    $publicReport = Report::where('is_secret', false)
        ->where('reporter_id', '!=', $warga->id)
        ->firstOrFail();

    ReportUpvote::firstOrCreate(
        ['report_id' => $publicReport->id, 'user_id' => $warga->id],
        ['is_watching' => true]
    );

    // ENH-01: GET /public/reports & /public/map-markers include has_upvoted & is_own_report
    $browseRes = $this->actingAs($warga, 'sanctum')
        ->getJson("/api/v1/public/reports?q={$publicReport->ticket_code}");
    $browseRes->assertStatus(200)
        ->assertJsonPath('data.0.ticket_code', $publicReport->ticket_code)
        ->assertJsonPath('data.0.has_upvoted', true)
        ->assertJsonPath('data.0.is_own_report', false);

    $markersRes = $this->actingAs($warga, 'sanctum')
        ->getJson('/api/v1/public/map-markers?overdue_only=false');
    $markersRes->assertStatus(200);
    $matchedMarker = collect($markersRes->json('data'))->firstWhere('ticket_code', $publicReport->ticket_code);
    expect($matchedMarker)->not->toBeNull()
        ->and($matchedMarker['has_upvoted'])->toBeTrue()
        ->and($matchedMarker)->toHaveKeys(['address_detail', 'district', 'thumbnail_url', 'is_own_report']);

    // ENH-02: GET /public/scorecard includes breakdown in summary and active_count/disputed_count per OPD
    $scorecardRes = $this->getJson('/api/v1/public/scorecard?year=2035');
    $scorecardRes->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                'summary' => ['pending_verification', 'in_progress', 'pending_sign_off', 'disputed'],
                'opd_scorecard' => [
                    '*' => ['active_count', 'disputed_count'],
                ],
            ],
        ]);

    // ENH-03: q search on inspectorate reports & audit logs + status=reopened on officer tasks
    $auditor = User::where('role', UserRole::INSPEKTORAT->value)->firstOrFail();
    $this->actingAs($auditor, 'sanctum')
        ->getJson("/api/v1/inspectorate/reports?q={$publicReport->ticket_code}&sort=oldest")
        ->assertStatus(200)
        ->assertJsonPath('meta.total', 1);

    $this->actingAs($auditor, 'sanctum')
        ->getJson("/api/v1/admin/audit-logs?q={$publicReport->ticket_code}")
        ->assertStatus(200)
        ->assertJsonPath('success', true);

    $officer = User::where('role', UserRole::PETUGAS->value)->firstOrFail();
    $this->actingAs($officer, 'sanctum')
        ->getJson('/api/v1/officer/tasks?status=reopened')
        ->assertStatus(200)
        ->assertJsonPath('success', true);

    // ENH-05: POST /api/v1/reports works with omitted title and auto-generates title
    $category = Category::where('route_by_district', false)->where('is_active', true)->firstOrFail();
    $village = Village::query()->firstOrFail();
    $photo = UploadedFile::fake()->image('damage.jpg', 640, 480);

    $createRes = $this->actingAs($warga, 'sanctum')
        ->post('/api/v1/reports', [
            'category_id' => $category->id,
            'district_id' => $village->district_id,
            'village_id' => $village->id,
            'latitude' => -7.7188,
            'longitude' => 109.0154,
            'address_detail' => 'Jl. Jenderal Sudirman No. 12',
            'description' => 'Jalan berlubang cukup dalam di depan pasar yang membahayakan pengendara motor.',
            'is_secret' => 'false',
            'photos' => [$photo],
        ], ['Accept' => 'application/json']);

    $createRes->assertStatus(201)
        ->assertJsonPath('success', true);

    $createdReport = Report::where('ticket_code', $createRes->json('data.ticket_code'))->firstOrFail();
    expect($createdReport->title)->toContain($category->name)
        ->and($createdReport->title)->toContain('Jl. Jenderal Sudirman No. 12');
});
