<?php

declare(strict_types=1);

use App\Enums\ReportStatus;
use App\Enums\UnitLevel;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\BudgetSchedule;
use App\Models\Category;
use App\Models\Dispute;
use App\Models\District;
use App\Models\Notification;
use App\Models\OpdUnit;
use App\Models\Rating;
use App\Models\Report;
use App\Models\ReportPhoto;
use App\Models\ReportUpvote;
use App\Models\User;
use App\Models\Village;
use Database\Seeders\CilacapSimulationSeeder;
use Database\Seeders\Support\CilacapSeedCatalog;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

it('creates all 14 core tables and 9 performance indexes in PostgreSQL', function (): void {
    $tables = [
        'opd_units', 'districts', 'villages', 'categories', 'users',
        'reports', 'report_photos', 'report_upvotes', 'budget_schedules',
        'budget_milestones', 'disputes', 'ratings', 'notifications', 'audit_logs',
    ];

    foreach ($tables as $table) {
        expect(Schema::hasTable($table))->toBeTrue("Missing table {$table}");
    }

    $indexes = collect(DB::select("SELECT indexname FROM pg_indexes WHERE schemaname = 'public'"))
        ->pluck('indexname')
        ->all();

    expect($indexes)->toContain(
        'idx_reports_public_list',
        'idx_reports_haversine_bbox',
        'idx_reports_unit_inbox',
        'idx_reports_officer_tasks',
        'idx_reports_sla_scheduler',
        'idx_reports_signoff_scheduler',
        'idx_photos_report_cycle',
        'idx_notifications_user_unread',
        'idx_audit_logs_report_time',
    );
});

it('seeds master data, 11 default accounts, 5 hero tickets, and >= 50 total reports with valid relations', function (): void {
    $this->seed(CilacapSimulationSeeder::class);

    expect(OpdUnit::active()->count())->toBe(29)
        ->and(OpdUnit::active()->where('level', UnitLevel::KECAMATAN->value)->count())->toBe(24)
        ->and(Category::active()->count())->toBe(7)
        ->and(District::count())->toBe(24)
        ->and(District::whereNotNull('opd_unit_id')->count())->toBe(24)
        ->and(Village::count())->toBeGreaterThanOrEqual(48)
        ->and(Report::count())->toBeGreaterThanOrEqual(50);

    $defaultEmails = [
        'warga.demo@pastara.id',
        'admin.dpupr@pastara.id',
        'admin.dishub@pastara.id',
        'admin.dlh@pastara.id',
        'admin.disdikbud@pastara.id',
        'admin.kec.majenang@pastara.id',
        'petugas.dpupr@pastara.id',
        'petugas.dishub@pastara.id',
        'petugas.dlh@pastara.id',
        'auditor.inspektorat@pastara.id',
        'superadmin@pastara.id',
    ];

    foreach ($defaultEmails as $email) {
        $user = User::where('email', $email)->first();
        expect($user)->not->toBeNull("Missing seeded user {$email}")
            ->and(Hash::check('Pastara2027!', $user->password))->toBeTrue();
    }

    $sada = Report::where('ticket_code', 'PST-SADA2027')->firstOrFail();
    $purw = Report::where('ticket_code', 'PST-PURW2027')->firstOrFail();
    $escrow = Report::where('ticket_code', 'PST-ESCROW01')->firstOrFail();
    $veto = Report::where('ticket_code', 'PST-VETO0001')->firstOrFail();
    $dupl = Report::where('ticket_code', 'PST-DUPL0001')->firstOrFail();

    expect($sada->status)->toBe(ReportStatus::BUDGET_SCHEDULED)
        ->and($sada->budgetSchedule)->toBeInstanceOf(BudgetSchedule::class)
        ->and($sada->budgetSchedule->milestones)->not->toBeEmpty()
        ->and($purw->is_secret)->toBeTrue()
        ->and($purw->verifySecretToken('TKN-DEMO-2027'))->toBeTrue()
        ->and($purw->verifySecretToken('TKN-SALAH-0000'))->toBeFalse()
        ->and($escrow->status)->toBe(ReportStatus::PENDING_CITIZEN_SIGN_OFF)
        ->and($escrow->photos)->toHaveCount(2)
        ->and($veto->status)->toBe(ReportStatus::DISPUTED)
        ->and($veto->geotag_warning)->toBeTrue()
        ->and($veto->geotag_distance_m)->toBe(620)
        ->and($veto->photos)->toHaveCount(3)
        ->and($veto->disputes->first())->toBeInstanceOf(Dispute::class)
        ->and($dupl->upvote_count)->toBe(14)
        ->and($dupl->upvotes)->toHaveCount(14);

    // Verify all 14 models' basic relations resolve without errors
    expect($dupl->reporter->role)->toBe(UserRole::WARGA)
        ->and($dupl->category)->toBeInstanceOf(Category::class)
        ->and($dupl->opdUnit)->toBeInstanceOf(OpdUnit::class)
        ->and($dupl->assignedOfficer)->toBeInstanceOf(User::class)
        ->and($dupl->district)->toBeInstanceOf(District::class)
        ->and($dupl->village)->toBeInstanceOf(Village::class)
        ->and($dupl->photos->first())->toBeInstanceOf(ReportPhoto::class)
        ->and($dupl->upvotes->first())->toBeInstanceOf(ReportUpvote::class)
        ->and($dupl->auditLogs->first())->toBeInstanceOf(AuditLog::class)
        ->and(Rating::count())->toBeGreaterThan(0)
        ->and(Notification::count())->toBeGreaterThan(0);
});

it('rejects UPDATE and DELETE on audit_logs via PostgreSQL trigger trg_audit_logs_immutable', function (): void {
    $this->seed(CilacapSimulationSeeder::class);

    $log = AuditLog::firstOrFail();

    expect(fn () => DB::transaction(fn () => DB::table('audit_logs')->where('id', $log->id)->update(['note' => 'manipulated'])))
        ->toThrow(QueryException::class, 'Table audit_logs is append-only');

    expect(fn () => DB::transaction(fn () => DB::table('audit_logs')->where('id', $log->id)->delete()))
        ->toThrow(QueryException::class, 'Table audit_logs is append-only');

    expect(fn () => $log->update(['note' => 'manipulated']))
        ->toThrow(LogicException::class);

    expect(fn () => $log->delete())
        ->toThrow(LogicException::class);

    expect(AuditLog::find($log->id))->not->toBeNull();
});

it('publishes authentic WebP photos, valid RKA PDFs, full 24-district coverage, and complete audit lifecycles', function (): void {
    Storage::fake('public');

    $this->seed(CilacapSimulationSeeder::class);

    $disk = Storage::disk('public');

    // Every seeded report photo & thumbnail exists and is a genuine multi-KB WebP asset
    $photos = ReportPhoto::all();
    expect($photos)->not->toBeEmpty();

    foreach ($photos as $photo) {
        $disk->assertExists($photo->file_path);
        $disk->assertExists($photo->thumbnail_path);

        $fullBytes = (string) $disk->get($photo->file_path);
        $thumbBytes = (string) $disk->get($photo->thumbnail_path);

        expect(strlen($fullBytes))->toBeGreaterThan(5000)
            ->and(substr($fullBytes, 0, 4))->toBe('RIFF')
            ->and(substr($fullBytes, 8, 4))->toBe('WEBP')
            ->and(strlen($thumbBytes))->toBeGreaterThan(2000)
            ->and(substr($thumbBytes, 0, 4))->toBe('RIFF')
            ->and(substr($thumbBytes, 8, 4))->toBe('WEBP');
    }

    // Valid readable RKA PDF document exists with page content
    $pdfPath = 'documents/2026/11/rka-dpupr-sadabumi-2027.pdf';
    $disk->assertExists($pdfPath);
    $pdfBytes = (string) $disk->get($pdfPath);
    expect($pdfBytes)->toStartWith('%PDF-1.4')
        ->and($pdfBytes)->toContain('/Type /Page')
        ->and($pdfBytes)->toContain('RKA-DPUPR-2027-014');

    // All 24 Cilacap districts have seeded reports; all core OPD/Inspektorat units and seeded Kecamatan units have cached scorecards
    $coveredDistricts = Report::query()->distinct('district_id')->count('district_id');
    expect($coveredDistricts)->toBe(24);

    $seededKecamatanWithReports = 0;
    foreach (OpdUnit::active()->get() as $unit) {
        $unitReports = Report::query()->where('opd_unit_id', $unit->id)->count();
        if ($unit->level !== UnitLevel::KECAMATAN) {
            expect($unitReports)->toBeGreaterThan(0, "Unit {$unit->code} has no seeded reports")
                ->and($unit->cached_compliance_score)->not->toBeNull("Unit {$unit->code} missing cached compliance score");
        } elseif ($unitReports > 0) {
            $seededKecamatanWithReports++;
            expect($unit->cached_compliance_score)->not->toBeNull("Kecamatan unit {$unit->code} missing cached compliance score");
        }
    }
    expect($seededKecamatanWithReports)->toBeGreaterThanOrEqual(5);

    // No generic boilerplate titles and complete chronological audit timelines for non-routed tickets
    expect(Report::query()->where('title', 'like', '%#0%')->count())->toBe(0);

    $closedSample = Report::with('auditLogs')->where('status', ReportStatus::VERIFIED_CLOSED->value)->firstOrFail();
    expect($closedSample->auditLogs->count())->toBeGreaterThanOrEqual(5);
});

it('syncs all curated seed media and legacy aliases in docker entrypoint and blocks 404 caching in nginx', function (): void {
    $entrypoint = (string) file_get_contents(base_path('docker/entrypoint.sh'));
    $nginx = (string) file_get_contents(base_path('docker/nginx.conf'));

    expect($entrypoint)
        ->toContain('database/seeders/media/reports/*.webp')
        ->toContain('database/seeders/media/documents/*.pdf')
        ->toContain('storage/app/public/reports/2026/11')
        ->toContain('storage/app/public/documents/2026/11');

    foreach (CilacapSeedCatalog::legacyMediaAliases() as $alias => $sourceKey) {
        expect($entrypoint)
            ->toContain("{$sourceKey}.webp")
            ->toContain("{$alias}.webp")
            ->toContain("{$sourceKey}-thumb.webp")
            ->toContain("{$alias}-thumb.webp");
    }

    foreach (CilacapSeedCatalog::mediaKeys() as $key) {
        expect(is_file(database_path("seeders/media/reports/{$key}.webp")))->toBeTrue("Missing {$key}.webp")
            ->and(is_file(database_path("seeders/media/reports/{$key}-thumb.webp")))->toBeTrue("Missing {$key}-thumb.webp");
    }

    expect($nginx)
        ->toContain('error_page 404 = @storage_not_found;')
        ->toContain('location @storage_not_found')
        ->toContain('no-store, no-cache, must-revalidate');
});
