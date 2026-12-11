<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\AuditActionType;
use App\Enums\DisputeStatus;
use App\Enums\IssueType;
use App\Enums\NotificationType;
use App\Enums\PhotoType;
use App\Enums\ReportStatus;
use App\Enums\ResolutionTrack;
use App\Enums\UnitLevel;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\BudgetMilestone;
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
use App\Services\ScorecardCalculatorService;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Seeders\Support\CilacapSeedCatalog;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class CilacapSimulationSeeder extends Seeder
{
    /** @var array<string, OpdUnit> */
    private array $units = [];

    /** @var array<string, Category> */
    private array $categories = [];

    /** @var array<string, District> */
    private array $districts = [];

    /** @var array<string, Village> */
    private array $villages = [];

    /** @var array<string, User> */
    private array $users = [];

    /** @var list<User> */
    private array $simCitizens = [];

    /** @var array<string, array{file: string, thumb: string}> */
    private array $mediaMap = [];

    /** @var array<string, Report> */
    private array $seededReports = [];

    public function run(): void
    {
        $this->ensureSeedMediaFiles();

        if (Report::query()->where('ticket_code', 'PST-SADA2027')->exists()) {
            $this->backfillFeAlignmentMetadata();

            return;
        }

        $this->seedOpdUnits();
        $this->seedCategories();
        $this->seedLocations();
        $this->seedUsers();
        $this->seedHeroTickets();
        $this->seedBackgroundTickets();
        $this->seedInitialNotifications();

        app(ScorecardCalculatorService::class)->recalculateAllUnits();
    }

    private function backfillFeAlignmentMetadata(): void
    {
        $shortNames = [
            'CAT-01' => 'Jalan & Jembatan',
            'CAT-02' => 'Lampu & Lalu Lintas',
            'CAT-03' => 'Sampah & Pohon',
            'CAT-04' => 'Drainase & Banjir',
            'CAT-05' => 'Fasilitas RT/RW',
            'CAT-06' => 'Sekolah & Pendidikan',
            'CAT-07' => 'Pungli & Maladministrasi',
        ];

        foreach ($shortNames as $code => $shortName) {
            Category::query()
                ->where('code', $code)
                ->whereNull('short_name')
                ->update(['short_name' => $shortName]);
        }

        $districtCoords = [
            '33.01.01' => [-7.5152, 108.7654],
            '33.01.02' => [-7.6264, 109.1021],
            '33.01.03' => [-7.6745, 109.1704],
            '33.01.04' => [-7.6842, 109.2661],
            '33.01.05' => [-7.6851, 109.3422],
            '33.01.06' => [-7.6328, 109.2471],
            '33.01.07' => [-7.6194, 109.1468],
            '33.01.08' => [-7.6145, 109.0195],
            '33.01.09' => [-7.5812, 108.9125],
            '33.01.10' => [-7.5295, 108.8594],
            '33.01.11' => [-7.4842, 108.7924],
            '33.01.12' => [-7.4104, 108.8982],
            '33.01.13' => [-7.3502, 108.8415],
            '33.01.14' => [-7.2995, 108.7634],
            '33.01.15' => [-7.3264, 108.6789],
            '33.01.16' => [-7.2591, 108.6184],
            '33.01.17' => [-7.5681, 109.2054],
            '33.01.18' => [-7.4412, 108.7845],
            '33.01.19' => [-7.5865, 108.7712],
            '33.01.20' => [-7.5418, 108.8902],
            '33.01.21' => [-7.7376, 109.0078],
            '33.01.22' => [-7.7165, 109.0154],
            '33.01.23' => [-7.6845, 109.0352],
            '33.01.24' => [-7.6945, 108.8562],
        ];

        foreach ($districtCoords as $code => [$lat, $lng]) {
            District::query()
                ->where('code', $code)
                ->where(static function ($q): void {
                    $q->whereNull('latitude')->orWhereNull('longitude');
                })
                ->update(['latitude' => $lat, 'longitude' => $lng]);
        }
    }

    private function ensureSeedMediaFiles(): void
    {
        $disk = Storage::disk('public');
        $mediaBaseDir = database_path('seeders/media/reports');
        $docsBaseDir = database_path('seeders/media/documents');

        // 1. Publish all 20 curated WebP media pairs (1200x750 full + 480x300 thumb)
        foreach (CilacapSeedCatalog::mediaKeys() as $key) {
            $filePath = "reports/2026/11/{$key}.webp";
            $thumbPath = "reports/2026/11/{$key}-thumb.webp";

            $this->publishMediaAsset($disk, "{$mediaBaseDir}/{$key}.webp", $filePath, 1200, 750);
            $this->publishMediaAsset($disk, "{$mediaBaseDir}/{$key}-thumb.webp", $thumbPath, 480, 300);

            $this->mediaMap[$key] = [
                'file' => $filePath,
                'thumb' => $thumbPath,
            ];
        }

        // 2. Publish legacy aliases (`seed-before`, `seed-after`, `seed-progress`, `seed-dispute`)
        //    using real photographic WebP assets for 100% backward compatibility with tests & old URLs.
        foreach (CilacapSeedCatalog::legacyMediaAliases() as $alias => $sourceKey) {
            $filePath = "reports/2026/11/{$alias}.webp";
            $thumbPath = "reports/2026/11/{$alias}-thumb.webp";

            $this->publishMediaAsset($disk, "{$mediaBaseDir}/{$sourceKey}.webp", $filePath, 1200, 750);
            $this->publishMediaAsset($disk, "{$mediaBaseDir}/{$sourceKey}-thumb.webp", $thumbPath, 480, 300);

            $this->mediaMap[$alias] = [
                'file' => $filePath,
                'thumb' => $thumbPath,
            ];
        }

        // 3. Publish valid readable APBD RKA PDF documents
        $sampleDocs = [
            'rka-dpupr-sadabumi-2027.pdf',
            'rka-dpupr-wanareja-2027.pdf',
            'rka-disdikbud-sidareja-2027.pdf',
        ];

        foreach ($sampleDocs as $filename) {
            $srcPdf = "{$docsBaseDir}/{$filename}";
            $targetPdf = "documents/2026/11/{$filename}";

            if (is_file($srcPdf)) {
                $bytes = (string) file_get_contents($srcPdf);
                if (! $disk->exists($targetPdf) || $disk->size($targetPdf) !== strlen($bytes)) {
                    $disk->put($targetPdf, $bytes);
                }
            } elseif (! $disk->exists($targetPdf)) {
                $disk->put($targetPdf, "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
            }
        }
    }

    private function publishMediaAsset(
        Filesystem $disk,
        string $sourcePath,
        string $targetPath,
        int $fallbackW,
        int $fallbackH
    ): void {
        if (is_file($sourcePath)) {
            $bytes = (string) file_get_contents($sourcePath);
            if ($bytes !== '' && (! $disk->exists($targetPath) || $disk->size($targetPath) !== strlen($bytes))) {
                $disk->put($targetPath, $bytes);
            }

            return;
        }

        if (! $disk->exists($targetPath)) {
            $disk->put($targetPath, $this->renderFallbackWebp($fallbackW, $fallbackH));
        }
    }

    private function renderFallbackWebp(int $width, int $height): string
    {
        if (function_exists('imagecreatetruecolor') && function_exists('imagewebp')) {
            $img = imagecreatetruecolor($width, $height);
            $color = imagecolorallocate($img, 17, 43, 68);
            imagefill($img, 0, 0, $color);

            ob_start();
            imagewebp($img, null, 80);
            $bytes = (string) ob_get_clean();
            imagedestroy($img);

            if ($bytes !== '') {
                return $bytes;
            }
        }

        return base64_decode('UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=') ?: '';
    }

    private function seedOpdUnits(): void
    {
        $items = [
            [
                'code' => 'DPUPR',
                'name' => 'Dinas Pekerjaan Umum dan Penataan Ruang',
                'level' => UnitLevel::OPD,
                'description' => 'Penanganan jalan kabupaten, jembatan, saluran drainase, dan pengendalian banjir wilayah.',
            ],
            [
                'code' => 'DISHUB',
                'name' => 'Dinas Perhubungan',
                'level' => UnitLevel::OPD,
                'description' => 'Penerangan jalan umum (PJU), rambu lalu lintas, marka jalan, dan APILL.',
            ],
            [
                'code' => 'DLH',
                'name' => 'Dinas Lingkungan Hidup',
                'level' => UnitLevel::OPD,
                'description' => 'Pengelolaan sampah liar, TPS, ruang terbuka hijau, dan penanganan pohon tumbang.',
            ],
            [
                'code' => 'DISDIKBUD',
                'name' => 'Dinas Pendidikan dan Kebudayaan',
                'level' => UnitLevel::OPD,
                'description' => 'Sarana prasarana dan layanan satuan pendidikan dasar serta kebudayaan daerah.',
            ],
            [
                'code' => 'INSPEKTORAT',
                'name' => 'Inspektorat Daerah Kabupaten Cilacap',
                'level' => UnitLevel::INSPEKTORAT,
                'description' => 'Pengawasan internal, penanganan aduan maladministrasi/pungli, dan sidang sengketa warga.',
            ],
            [
                'code' => 'DESA_SADABUMI',
                'name' => 'Pemerintah Desa Sadabumi (Kec. Majenang)',
                'level' => UnitLevel::DESA,
                'description' => 'Pemerintah Desa Sadabumi untuk penanganan fasilitas lingkungan tingkat desa.',
            ],
            [
                'code' => 'DESA_PURWODADI',
                'name' => 'Pemerintah Desa Purwodadi (Kec. Patimuan)',
                'level' => UnitLevel::DESA,
                'description' => 'Pemerintah Desa Purwodadi untuk penanganan fasilitas lingkungan tingkat desa.',
            ],
            [
                'code' => 'DESA_UMUM',
                'name' => 'Pemerintah Desa/Kelurahan Terpadu (Fallback Wilayah)',
                'level' => UnitLevel::DESA,
                'description' => 'Unit koordinasi terpadu untuk desa/kelurahan yang belum memiliki admin mandiri.',
            ],
        ];

        foreach ($items as $item) {
            $unit = OpdUnit::create($item + ['is_active' => true]);
            $this->units[$unit->code] = $unit;
        }
    }

    private function seedCategories(): void
    {
        $items = [
            [
                'code' => 'CAT-01',
                'name' => 'Jalan & Jembatan Rusak',
                'short_name' => 'Jalan & Jembatan',
                'description' => 'Jalan berlubang, amblas, jembatan rusak, dan kerusakan konstruksi ruas jalan.',
                'default_opd_unit_id' => $this->units['DPUPR']->id,
                'route_by_village' => false,
                'default_sla_hours' => 72,
                'issue_type' => IssueType::LINEAR,
                'duplicate_radius_m' => 750,
                'geotag_tolerance_m' => 500,
                'recommend_secret' => false,
            ],
            [
                'code' => 'CAT-02',
                'name' => 'Lampu Jalan, Rambu & Lalu Lintas',
                'short_name' => 'Lampu & Lalu Lintas',
                'description' => 'Lampu PJU padam, tiang miring, rambu rusak, dan lampu lalu lintas bermasalah.',
                'default_opd_unit_id' => $this->units['DISHUB']->id,
                'route_by_village' => false,
                'default_sla_hours' => 24,
                'issue_type' => IssueType::POINT,
                'duplicate_radius_m' => 200,
                'geotag_tolerance_m' => 100,
                'recommend_secret' => false,
            ],
            [
                'code' => 'CAT-03',
                'name' => 'Sampah & Pohon',
                'short_name' => 'Sampah & Pohon',
                'description' => 'Tumpukan sampah liar, TPS meluber, dahan membahayakan, dan pohon tumbang.',
                'default_opd_unit_id' => $this->units['DLH']->id,
                'route_by_village' => false,
                'default_sla_hours' => 48,
                'issue_type' => IssueType::POINT,
                'duplicate_radius_m' => 200,
                'geotag_tolerance_m' => 100,
                'recommend_secret' => false,
            ],
            [
                'code' => 'CAT-04',
                'name' => 'Saluran/Drainase & Banjir Lingkungan',
                'short_name' => 'Drainase & Banjir',
                'description' => 'Drainase tersumbat, gorong-gorong pecah, dan genangan banjir pada ruas jalan.',
                'default_opd_unit_id' => $this->units['DPUPR']->id,
                'route_by_village' => false,
                'default_sla_hours' => 72,
                'issue_type' => IssueType::LINEAR,
                'duplicate_radius_m' => 750,
                'geotag_tolerance_m' => 500,
                'recommend_secret' => false,
            ],
            [
                'code' => 'CAT-05',
                'name' => 'Fasilitas Lingkungan RT/RW (gang, got kecil)',
                'short_name' => 'Fasilitas RT/RW',
                'description' => 'Jalan lingkungan/gang, saluran RT/RW, dan fasilitas umum skala desa/kelurahan.',
                'default_opd_unit_id' => null,
                'route_by_village' => true,
                'default_sla_hours' => 72,
                'issue_type' => IssueType::POINT,
                'duplicate_radius_m' => 200,
                'geotag_tolerance_m' => 100,
                'recommend_secret' => false,
            ],
            [
                'code' => 'CAT-06',
                'name' => 'Sekolah & Pendidikan',
                'short_name' => 'Sekolah & Pendidikan',
                'description' => 'Keamanan lingkungan sekolah, ruang kelas rusak, dan layanan pendidikan dasar.',
                'default_opd_unit_id' => $this->units['DISDIKBUD']->id,
                'route_by_village' => false,
                'default_sla_hours' => 72,
                'issue_type' => IssueType::POINT,
                'duplicate_radius_m' => 200,
                'geotag_tolerance_m' => 100,
                'recommend_secret' => true,
            ],
            [
                'code' => 'CAT-07',
                'name' => 'Pungli / Maladministrasi Layanan',
                'short_name' => 'Pungli & Maladministrasi',
                'description' => 'Indikasi pungutan liar, penundaan berlarut, atau penyalahgunaan wewenang layanan.',
                'default_opd_unit_id' => $this->units['INSPEKTORAT']->id,
                'route_by_village' => false,
                'default_sla_hours' => 48,
                'issue_type' => IssueType::POINT,
                'duplicate_radius_m' => 200,
                'geotag_tolerance_m' => 100,
                'recommend_secret' => true,
            ],
        ];

        foreach ($items as $item) {
            $cat = Category::create($item + ['is_active' => true]);
            $this->categories[$cat->code] = $cat;
        }
    }

    private function seedLocations(): void
    {
        $districtList = [
            ['33.01.01', 'Kedungreja', -7.5152, 108.7654, [['Kedungreja', 'DESA', null], ['Tambaksari', 'DESA', null]]],
            ['33.01.02', 'Kesugihan', -7.6264, 109.1021, [['Kesugihan', 'DESA', null], ['Planjan', 'DESA', null]]],
            ['33.01.03', 'Adipala', -7.6745, 109.1704, [['Adipala', 'DESA', null], ['Bunton', 'DESA', null]]],
            ['33.01.04', 'Binangun', -7.6842, 109.2661, [['Binangun', 'DESA', null], ['Widara Payung', 'DESA', null]]],
            ['33.01.05', 'Nusawungu', -7.6851, 109.3422, [['Nusawungu', 'DESA', null], ['Jetis', 'DESA', null]]],
            ['33.01.06', 'Kroya', -7.6328, 109.2471, [['Kroya', 'DESA', null], ['Bajing', 'DESA', null]]],
            ['33.01.07', 'Maos', -7.6194, 109.1468, [['Maos Kidul', 'DESA', null], ['Maos Lor', 'DESA', null]]],
            ['33.01.08', 'Jeruklegi', -7.6145, 109.0195, [['Jeruklegi Kulon', 'DESA', null], ['Jeruklegi Wetan', 'DESA', null]]],
            ['33.01.09', 'Kawunganten', -7.5812, 108.9125, [['Kawunganten', 'DESA', null], ['Bojong', 'DESA', null]]],
            ['33.01.10', 'Gandrungmangu', -7.5295, 108.8594, [['Gandrungmangu', 'DESA', null], ['Sidaurip', 'DESA', null]]],
            ['33.01.11', 'Sidareja', -7.4842, 108.7924, [['Sidareja', 'DESA', null], ['Tinggarjaya', 'DESA', null]]],
            ['33.01.12', 'Karangpucung', -7.4104, 108.8982, [['Karangpucung', 'DESA', null], ['Ciporos', 'DESA', null]]],
            ['33.01.13', 'Cimanggu', -7.3502, 108.8415, [['Cimanggu', 'DESA', null], ['Cibalung', 'DESA', null]]],
            ['33.01.14', 'Majenang', -7.2995, 108.7634, [['Sadabumi', 'DESA', 'DESA_SADABUMI'], ['Ujungbarang', 'DESA', null], ['Jenang', 'DESA', null]]],
            ['33.01.15', 'Wanareja', -7.3264, 108.6789, [['Wanareja', 'DESA', null], ['Bantar', 'DESA', null]]],
            ['33.01.16', 'Dayeuhluhur', -7.2591, 108.6184, [['Dayeuhluhur', 'DESA', null], ['Matenggeng', 'DESA', null]]],
            ['33.01.17', 'Sampang', -7.5681, 109.2054, [['Sampang', 'DESA', null], ['Karangtengah', 'DESA', null]]],
            ['33.01.18', 'Cipari', -7.4412, 108.7845, [['Cipari', 'DESA', null], ['Segaralangu', 'DESA', null]]],
            ['33.01.19', 'Patimuan', -7.5865, 108.7712, [['Purwodadi', 'DESA', 'DESA_PURWODADI'], ['Patimuan', 'DESA', null]]],
            ['33.01.20', 'Bantarsari', -7.5418, 108.8902, [['Bantarsari', 'DESA', null], ['Kamulyan', 'DESA', null]]],
            ['33.01.21', 'Cilacap Selatan', -7.7376, 109.0078, [['Tambakreja', 'KELURAHAN', null], ['Sidakaya', 'KELURAHAN', null]]],
            ['33.01.22', 'Cilacap Tengah', -7.7165, 109.0154, [['Sidanegara', 'KELURAHAN', null], ['Donan', 'KELURAHAN', null], ['Gunungsimping', 'KELURAHAN', null]]],
            ['33.01.23', 'Cilacap Utara', -7.6845, 109.0352, [['Gumilir', 'KELURAHAN', null], ['Tritih Kulon', 'KELURAHAN', null]]],
            ['33.01.24', 'Kampung Laut', -7.6945, 108.8562, [['Ujung Alang', 'DESA', null], ['Klaces', 'DESA', null]]],
        ];

        foreach ($districtList as [$code, $name, $lat, $lng, $villages]) {
            $district = District::create([
                'code' => $code,
                'name' => $name,
                'latitude' => $lat,
                'longitude' => $lng,
            ]);
            $this->districts[$name] = $district;

            foreach ($villages as [$vName, $vType, $unitCode]) {
                $village = Village::create([
                    'district_id' => $district->id,
                    'opd_unit_id' => $unitCode !== null ? $this->units[$unitCode]->id : null,
                    'name' => $vName,
                    'type' => $vType,
                ]);
                $this->villages["{$name}:{$vName}"] = $village;
            }
        }
    }

    private function seedUsers(): void
    {
        $password = Hash::make('Pastara2027!');

        // Exact 11 default test accounts required by FR-049 & automated test suite
        $accounts = [
            ['Warga Pelapor Uji', 'warga.demo@pastara.id', UserRole::WARGA, null, '081200000001'],
            ['Admin DPUPR Cilacap', 'admin.dpupr@pastara.id', UserRole::ADMIN_UNIT, 'DPUPR', '081200000002'],
            ['Admin Dishub Cilacap', 'admin.dishub@pastara.id', UserRole::ADMIN_UNIT, 'DISHUB', '081200000003'],
            ['Admin DLH Cilacap', 'admin.dlh@pastara.id', UserRole::ADMIN_UNIT, 'DLH', '081200000004'],
            ['Admin Disdikbud Cilacap', 'admin.disdikbud@pastara.id', UserRole::ADMIN_UNIT, 'DISDIKBUD', '081200000005'],
            ['Admin Desa Sadabumi', 'admin.sadabumi@pastara.id', UserRole::ADMIN_UNIT, 'DESA_SADABUMI', '081200000006'],
            ['Petugas Teknis DPUPR', 'petugas.dpupr@pastara.id', UserRole::PETUGAS, 'DPUPR', '081200000007'],
            ['Petugas PJU Dishub', 'petugas.dishub@pastara.id', UserRole::PETUGAS, 'DISHUB', '081200000008'],
            ['Petugas Kebersihan DLH', 'petugas.dlh@pastara.id', UserRole::PETUGAS, 'DLH', '081200000009'],
            ['Auditor Inspektorat Daerah', 'auditor.inspektorat@pastara.id', UserRole::INSPEKTORAT, 'INSPEKTORAT', '081200000010'],
            ['Super Admin Pastara', 'superadmin@pastara.id', UserRole::SUPER_ADMIN, null, '081200000011'],
        ];

        $allOperational = array_merge($accounts, CilacapSeedCatalog::extraOperationalAccounts());

        foreach ($allOperational as [$name, $email, $role, $unitCode, $phone]) {
            $user = User::create([
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'phone' => $phone,
                'role' => $role,
                'opd_unit_id' => $unitCode !== null ? $this->units[$unitCode]->id : null,
                'is_active' => true,
            ]);
            $this->users[$email] = $user;
        }

        // 15 realistic Indonesian citizen accounts for authentic masked names & upvote distributions
        foreach (CilacapSeedCatalog::simulationCitizenNames() as $index => $citizenName) {
            $num = str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT);
            $citizen = User::create([
                'name' => $citizenName,
                'email' => "warga.sim{$num}@pastara.id",
                'password' => $password,
                'phone' => null,
                'role' => UserRole::WARGA,
                'opd_unit_id' => null,
                'is_active' => true,
            ]);
            $this->simCitizens[] = $citizen;
            $this->users[$citizen->email] = $citizen;
        }
    }

    private function seedHeroTickets(): void
    {
        $now = CarbonImmutable::now('UTC');
        $wargaDemo = $this->users['warga.demo@pastara.id'];

        // 1. PST-SADA2027 — Jalur 2 APBD (Sadabumi)
        $cat01 = $this->categories['CAT-01'];
        $sada = Report::create([
            'ticket_code' => 'PST-SADA2027',
            'reporter_id' => $wargaDemo->id,
            'category_id' => $cat01->id,
            'opd_unit_id' => $this->units['DPUPR']->id,
            'district_id' => $this->districts['Majenang']->id,
            'village_id' => $this->villages['Majenang:Sadabumi']->id,
            'title' => 'Kerusakan Ruas Jl. Sadabumi–Ujungbarang, Kec. Majenang',
            'description_sanitized' => 'Aspal ruas jalan kabupaten antara Desa Sadabumi menuju Ujungbarang mengelupas berat sepanjang 450 meter dan membahayakan kendaraan warga.',
            'latitude' => -7.2915000,
            'longitude' => 108.7420000,
            'address_detail' => 'Ruas Jl. Sadabumi KM 3, dekat jembatan sungai',
            'is_secret' => false,
            'resolution_track' => ResolutionTrack::APBD,
            'status' => ReportStatus::BUDGET_SCHEDULED,
            'current_cycle' => 1,
            'issue_type_snapshot' => $cat01->issue_type,
            'duplicate_radius_snapshot_m' => $cat01->duplicate_radius_m,
            'geotag_tolerance_snapshot_m' => $cat01->geotag_tolerance_m,
            'sla_hours_snapshot' => $cat01->default_sla_hours,
            'upvote_count' => 12,
            'created_at' => $now->subDays(18),
            'updated_at' => $now->subDays(5),
        ]);
        $this->attachPhoto($sada, $wargaDemo, PhotoType::BEFORE, 'road-before-1', 1, 1);
        $this->seedUpvotes($sada, 12);
        $this->seededReports[$sada->ticket_code] = $sada;

        $schedule = BudgetSchedule::create([
            'report_id' => $sada->id,
            'fiscal_year' => 2027,
            'proposal_ref_number' => 'RKA-DPUPR-2027-014',
            'target_quarter' => 'Q2',
            'estimated_budget' => 850000000.00,
            'document_proof_path' => 'documents/2026/11/rka-dpupr-sadabumi-2027.pdf',
            'document_due_at' => $now->subDays(10),
            'document_uploaded_at' => $now->subDays(13),
            'last_milestone_updated_at' => $now->subDays(5),
            'created_by_user_id' => $this->users['admin.dpupr@pastara.id']->id,
        ]);
        BudgetMilestone::create([
            'budget_schedule_id' => $schedule->id,
            'updated_by_user_id' => $this->users['admin.dpupr@pastara.id']->id,
            'quarter_label' => '2026-Q4',
            'progress_note' => 'Survei teknis dan penyusunan DED rekonstruksi ruas Sadabumi–Ujungbarang telah selesai diverifikasi.',
            'attachment_path' => 'documents/2026/11/rka-dpupr-sadabumi-2027.pdf',
            'created_at' => $now->subDays(5),
        ]);
        $this->appendAudit($sada, $wargaDemo, 'WARGA', null, AuditActionType::SUBMITTED, null, ReportStatus::SUBMITTED, 'Laporan kerusakan jalan dikirim oleh warga.', $now->subDays(18));
        $this->appendAudit($sada, null, 'SYSTEM', null, AuditActionType::ROUTED, ReportStatus::SUBMITTED, ReportStatus::ROUTED_TO_UNIT, 'Dirutekan otomatis ke DPUPR.', $now->subDays(18)->addMinutes(2));
        $this->appendAudit($sada, $this->users['admin.dpupr@pastara.id'], 'ADMIN_UNIT', $this->units['DPUPR']->name, AuditActionType::BUDGET_SCHEDULED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::BUDGET_SCHEDULED, 'Dijadwalkan pada APBD Tahun Anggaran 2027 Q2 (RKA-DPUPR-2027-014).', $now->subDays(16));
        $this->appendAudit($sada, $this->users['admin.dpupr@pastara.id'], 'ADMIN_UNIT', $this->units['DPUPR']->name, AuditActionType::MILESTONE_UPDATED, ReportStatus::BUDGET_SCHEDULED, ReportStatus::BUDGET_SCHEDULED, 'Pembaruan milestone 2026-Q4: dokumen usulan RKA dan DED rekonstruksi telah diunggah.', $now->subDays(5));

        // 2. PST-PURW2027 — Mode Rahasia Ber-Token (Purwodadi)
        $cat06 = $this->categories['CAT-06'];
        $officerDisdikbud = $this->users['petugas.disdikbud@pastara.id'];
        $purw = Report::create([
            'ticket_code' => 'PST-PURW2027',
            'reporter_id' => $wargaDemo->id,
            'category_id' => $cat06->id,
            'opd_unit_id' => $this->units['DISDIKBUD']->id,
            'assigned_officer_id' => $officerDisdikbud->id,
            'district_id' => $this->districts['Patimuan']->id,
            'village_id' => $this->villages['Patimuan:Purwodadi']->id,
            'title' => 'Aduan Keamanan Siswa Lingkungan Sekolah Dasar di Kec. Patimuan',
            'description_sanitized' => 'Terdapat gangguan keamanan siswa dan pagar sekolah yang rusak di area SD wilayah Patimuan sehingga memerlukan penanganan pengawasan segera. Kontak wali murid [NO. HP DISENSOR].',
            'latitude' => -7.5890000,
            'longitude' => 108.7710000,
            'address_detail' => 'Lingkungan Sekolah Dasar Desa Purwodadi, Kec. Patimuan',
            'is_secret' => true,
            'secret_token_hash' => Report::hashSecretToken('TKN-DEMO-2027'),
            'resolution_track' => ResolutionTrack::OPERATIONAL,
            'status' => ReportStatus::IN_PROGRESS,
            'current_cycle' => 1,
            'issue_type_snapshot' => $cat06->issue_type,
            'duplicate_radius_snapshot_m' => $cat06->duplicate_radius_m,
            'geotag_tolerance_snapshot_m' => $cat06->geotag_tolerance_m,
            'sla_hours_snapshot' => $cat06->default_sla_hours,
            'sla_started_at' => $now->subHours(18),
            'sla_cycle_started_at' => $now->subHours(18),
            'sla_deadline_at' => $now->addHours(54),
            'created_at' => $now->subHours(20),
            'updated_at' => $now->subHours(18),
        ]);
        $this->attachPhoto($purw, $wargaDemo, PhotoType::BEFORE, 'school-before-1', 1, 1);
        $this->seededReports[$purw->ticket_code] = $purw;
        $this->appendAudit($purw, $wargaDemo, 'WARGA', null, AuditActionType::SUBMITTED, null, ReportStatus::SUBMITTED, 'Laporan sensitif mode rahasia dikirim.', $now->subHours(20));
        $this->appendAudit($purw, null, 'SYSTEM', null, AuditActionType::ROUTED, ReportStatus::SUBMITTED, ReportStatus::ROUTED_TO_UNIT, 'Dirutekan otomatis ke Disdikbud.', $now->subHours(20)->addMinutes(2));
        $this->appendAudit($purw, $this->users['admin.disdikbud@pastara.id'], 'ADMIN_UNIT', $this->units['DISDIKBUD']->name, AuditActionType::ASSIGNED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::IN_PROGRESS, 'Ditugaskan untuk peninjauan lapangan tanpa membuka identitas pelapor.', $now->subHours(18));

        // 3. PST-ESCROW01 — Pending Citizen Sign-Off (Homepage Before-After Slider)
        // Uses legacy `seed-before` / `seed-after` paths (now populated with real Cilacap PJU night photos)
        $cat02 = $this->categories['CAT-02'];
        $officerDishub = $this->users['petugas.dishub@pastara.id'];
        $escrow = Report::create([
            'ticket_code' => 'PST-ESCROW01',
            'reporter_id' => $wargaDemo->id,
            'category_id' => $cat02->id,
            'opd_unit_id' => $this->units['DISHUB']->id,
            'assigned_officer_id' => $officerDishub->id,
            'district_id' => $this->districts['Cilacap Tengah']->id,
            'village_id' => $this->villages['Cilacap Tengah:Sidanegara']->id,
            'title' => 'Lampu PJU Padam di Jl. Gatot Subroto, Cilacap Tengah',
            'description_sanitized' => 'Lampu PJU di depan pertigaan padam sejak 2 malam lalu sehingga ruas jalan gelap bagi pengendara dan pelajar subuh. Hubungi saya di [NO. HP DISENSOR].',
            'latitude' => -7.7188000,
            'longitude' => 109.0154000,
            'address_detail' => 'Depan pertigaan utama Jl. Gatot Subroto',
            'is_secret' => false,
            'resolution_track' => ResolutionTrack::OPERATIONAL,
            'status' => ReportStatus::PENDING_CITIZEN_SIGN_OFF,
            'current_cycle' => 1,
            'issue_type_snapshot' => $cat02->issue_type,
            'duplicate_radius_snapshot_m' => $cat02->duplicate_radius_m,
            'geotag_tolerance_snapshot_m' => $cat02->geotag_tolerance_m,
            'sla_hours_snapshot' => $cat02->default_sla_hours,
            'sla_started_at' => $now->subHours(12),
            'sla_cycle_started_at' => $now->subHours(12),
            'sla_paused_at' => $now->subHours(2),
            'sla_deadline_at' => $now->addHours(12),
            'signoff_started_at' => $now->subHours(2),
            'signoff_deadline_at' => $now->addHours(70),
            'geotag_warning' => false,
            'geotag_distance_m' => 28,
            'officer_action_note' => 'Bohlam LED 90W dan ballast yang korslet telah diganti baru. Uji nyala pukul 19:15 WIB seluruh titik menyala terang.',
            'upvote_count' => 8,
            'created_at' => $now->subHours(14),
            'updated_at' => $now->subHours(2),
        ]);
        $this->attachPhoto($escrow, $wargaDemo, PhotoType::BEFORE, 'seed-before', 1, 1);
        $this->attachPhoto($escrow, $officerDishub, PhotoType::AFTER, 'seed-after', 1, 1, -7.7186000, 109.0155000, $now->subHours(3), 28, false);
        $this->seedUpvotes($escrow, 8);
        $this->seededReports[$escrow->ticket_code] = $escrow;
        $this->appendAudit($escrow, $wargaDemo, 'WARGA', null, AuditActionType::SUBMITTED, null, ReportStatus::SUBMITTED, 'Laporan lampu PJU padam dikirim.', $now->subHours(14));
        $this->appendAudit($escrow, null, 'SYSTEM', null, AuditActionType::ROUTED, ReportStatus::SUBMITTED, ReportStatus::ROUTED_TO_UNIT, 'Dirutekan otomatis ke Dinas Perhubungan.', $now->subHours(14)->addMinutes(2));
        $this->appendAudit($escrow, $this->users['admin.dishub@pastara.id'], 'ADMIN_UNIT', $this->units['DISHUB']->name, AuditActionType::ASSIGNED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::IN_PROGRESS, 'Petugas PJU Dishub ditugaskan ke lokasi.', $now->subHours(12));
        $this->appendAudit($escrow, $officerDishub, 'PETUGAS', $this->units['DISHUB']->name, AuditActionType::EVIDENCE_SUBMITTED, ReportStatus::IN_PROGRESS, ReportStatus::PENDING_CITIZEN_SIGN_OFF, 'Perbaikan selesai, menunggu konfirmasi warga (72 jam).', $now->subHours(2));

        // 4. PST-VETO0001 — Disputed (Geotag Warning 620m, 3 visually distinct photos)
        $officerDpupr = $this->users['petugas.dpupr@pastara.id'];
        $veto = Report::create([
            'ticket_code' => 'PST-VETO0001',
            'reporter_id' => $wargaDemo->id,
            'category_id' => $cat01->id,
            'opd_unit_id' => $this->units['DPUPR']->id,
            'assigned_officer_id' => $officerDpupr->id,
            'district_id' => $this->districts['Kroya']->id,
            'village_id' => $this->villages['Kroya:Kroya']->id,
            'title' => 'Tambal Sulam Jalan Berlubang di Kec. Kroya',
            'description_sanitized' => 'Lubang jalan cukup dalam di dekat pasar Kroya sering menyebabkan pengendara motor terjatuh saat hujan menggenangi aspal.',
            'latitude' => -7.6305000,
            'longitude' => 109.2470000,
            'address_detail' => 'Jl. Ahmad Yani, sebelah barat Pasar Kroya',
            'is_secret' => false,
            'resolution_track' => ResolutionTrack::OPERATIONAL,
            'status' => ReportStatus::DISPUTED,
            'current_cycle' => 1,
            'issue_type_snapshot' => $cat01->issue_type,
            'duplicate_radius_snapshot_m' => $cat01->duplicate_radius_m,
            'geotag_tolerance_snapshot_m' => $cat01->geotag_tolerance_m,
            'sla_hours_snapshot' => $cat01->default_sla_hours,
            'sla_started_at' => $now->subDays(4),
            'sla_cycle_started_at' => $now->subDays(4),
            'sla_paused_at' => $now->subDays(2),
            'sla_deadline_at' => $now->subDay(),
            'signoff_started_at' => $now->subDays(2),
            'signoff_deadline_at' => $now->addDay(),
            'geotag_warning' => true,
            'geotag_distance_m' => 620,
            'officer_action_note' => 'Penambalan lubang dengan coldmix telah dilakukan.',
            'upvote_count' => 6,
            'created_at' => $now->subDays(5),
            'updated_at' => $now->subDay(),
        ]);
        $this->attachPhoto($veto, $wargaDemo, PhotoType::BEFORE, 'road-before-2', 1, 1);
        $this->attachPhoto($veto, $officerDpupr, PhotoType::AFTER, 'pju-before-2', 1, 1, -7.6250000, 109.2480000, $now->subDays(2), 620, true);
        $this->attachPhoto($veto, $wargaDemo, PhotoType::DISPUTE, 'seed-dispute', 1, 1);
        $this->seedUpvotes($veto, 6);
        $this->seededReports[$veto->ticket_code] = $veto;
        Dispute::create([
            'report_id' => $veto->id,
            'cycle' => 1,
            'raised_by_user_id' => $wargaDemo->id,
            'citizen_reason' => 'Foto perbaikan yang diunggah petugas bukan di titik lubang depan Pasar Kroya (berjarak 620 meter), lokasi asli masih berlubang dan tergenang air.',
            'status' => DisputeStatus::PENDING,
        ]);
        $this->appendAudit($veto, $wargaDemo, 'WARGA', null, AuditActionType::SUBMITTED, null, ReportStatus::SUBMITTED, 'Laporan jalan berlubang dekat Pasar Kroya dikirim.', $now->subDays(5));
        $this->appendAudit($veto, null, 'SYSTEM', null, AuditActionType::ROUTED, ReportStatus::SUBMITTED, ReportStatus::ROUTED_TO_UNIT, 'Dirutekan otomatis ke DPUPR.', $now->subDays(5)->addMinutes(2));
        $this->appendAudit($veto, $this->users['admin.dpupr@pastara.id'], 'ADMIN_UNIT', $this->units['DPUPR']->name, AuditActionType::ASSIGNED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::IN_PROGRESS, 'Petugas Teknis DPUPR ditugaskan melakukan penambalan.', $now->subDays(4));
        $this->appendAudit($veto, $officerDpupr, 'PETUGAS', $this->units['DPUPR']->name, AuditActionType::EVIDENCE_SUBMITTED, ReportStatus::IN_PROGRESS, ReportStatus::PENDING_CITIZEN_SIGN_OFF, 'Klaim perbaikan diunggah (terdeteksi peringatan geotag 620 m).', $now->subDays(2));
        $this->appendAudit($veto, $wargaDemo, 'WARGA', null, AuditActionType::CITIZEN_REJECTED, ReportStatus::PENDING_CITIZEN_SIGN_OFF, ReportStatus::DISPUTED, 'Pelapor mengajukan veto terhadap bukti perbaikan beserta foto kondisi aktual.', $now->subDay());

        // 5. PST-DUPL0001 — In Progress Zona Kuning (-7.6350, 109.0180, 14 Upvote)
        $cat03 = $this->categories['CAT-03'];
        $officerDlh = $this->users['petugas.dlh@pastara.id'];
        $dupl = Report::create([
            'ticket_code' => 'PST-DUPL0001',
            'reporter_id' => $this->simCitizens[0]->id,
            'category_id' => $cat03->id,
            'opd_unit_id' => $this->units['DLH']->id,
            'assigned_officer_id' => $officerDlh->id,
            'district_id' => $this->districts['Jeruklegi']->id,
            'village_id' => $this->villages['Jeruklegi:Jeruklegi Kulon']->id,
            'title' => 'Tumpukan Sampah Liar Tepi Jalan Raya Jeruklegi',
            'description_sanitized' => 'Tumpukan sampah rumah tangga menumpuk di bahu Jalan Raya Jeruklegi dan menimbulkan bau menyengat bagi pengguna jalan.',
            'latitude' => -7.6350000,
            'longitude' => 109.0180000,
            'address_detail' => 'Bahu Jalan Raya Jeruklegi KM 11',
            'is_secret' => false,
            'resolution_track' => ResolutionTrack::OPERATIONAL,
            'status' => ReportStatus::IN_PROGRESS,
            'current_cycle' => 1,
            'issue_type_snapshot' => $cat03->issue_type,
            'duplicate_radius_snapshot_m' => $cat03->duplicate_radius_m,
            'geotag_tolerance_snapshot_m' => $cat03->geotag_tolerance_m,
            'sla_hours_snapshot' => $cat03->default_sla_hours,
            'sla_started_at' => $now->subHours(38),
            'sla_cycle_started_at' => $now->subHours(38),
            'sla_deadline_at' => $now->addHours(10),
            'sla_warning_notified_at' => $now->subHours(4),
            'upvote_count' => 14,
            'created_at' => $now->subHours(40),
            'updated_at' => $now->subHours(4),
        ]);
        $this->attachPhoto($dupl, $this->simCitizens[0], PhotoType::BEFORE, 'trash-before-1', 1, 1);
        $this->seedUpvotes($dupl, 14, true);
        $this->seededReports[$dupl->ticket_code] = $dupl;
        $this->appendAudit($dupl, $this->simCitizens[0], 'WARGA', null, AuditActionType::SUBMITTED, null, ReportStatus::SUBMITTED, 'Laporan tumpukan sampah liar dikirim.', $now->subHours(40));
        $this->appendAudit($dupl, null, 'SYSTEM', null, AuditActionType::ROUTED, ReportStatus::SUBMITTED, ReportStatus::ROUTED_TO_UNIT, 'Dirutekan otomatis ke Dinas Lingkungan Hidup.', $now->subHours(40)->addMinutes(2));
        $this->appendAudit($dupl, $this->users['admin.dlh@pastara.id'], 'ADMIN_UNIT', $this->units['DLH']->name, AuditActionType::ASSIGNED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::IN_PROGRESS, 'Petugas DLH ditugaskan mengangkut tumpukan sampah.', $now->subHours(38));
        $this->appendAudit($dupl, null, 'SYSTEM', null, AuditActionType::SLA_WARNING, ReportStatus::IN_PROGRESS, ReportStatus::IN_PROGRESS, 'SLA memasuki Zona Kuning (>= 70%).', $now->subHours(4));
    }

    private function seedBackgroundTickets(): void
    {
        $now = CarbonImmutable::now('UTC');
        $auditor = $this->users['auditor.inspektorat@pastara.id'];

        $unitAdminByCode = [
            'DPUPR' => $this->users['admin.dpupr@pastara.id'],
            'DISHUB' => $this->users['admin.dishub@pastara.id'],
            'DLH' => $this->users['admin.dlh@pastara.id'],
            'DISDIKBUD' => $this->users['admin.disdikbud@pastara.id'],
            'INSPEKTORAT' => $auditor,
            'DESA_SADABUMI' => $this->users['admin.sadabumi@pastara.id'],
            'DESA_PURWODADI' => $this->users['admin.purwodadi@pastara.id'],
            'DESA_UMUM' => $this->users['admin.desaumum@pastara.id'],
        ];

        $defaultOfficerByUnit = [
            'DPUPR' => $this->users['petugas.dpupr@pastara.id'],
            'DISHUB' => $this->users['petugas.dishub@pastara.id'],
            'DLH' => $this->users['petugas.dlh@pastara.id'],
            'DISDIKBUD' => $this->users['petugas.disdikbud@pastara.id'],
            'INSPEKTORAT' => $this->users['petugas.inspektorat@pastara.id'],
            'DESA_SADABUMI' => $this->users['petugas.sadabumi@pastara.id'],
            'DESA_PURWODADI' => $this->users['petugas.purwodadi@pastara.id'],
            'DESA_UMUM' => $this->users['petugas.desaumum@pastara.id'],
        ];

        foreach (CilacapSeedCatalog::backgroundReports() as $item) {
            /** @var ReportStatus $status */
            $status = $item['status'];
            $cat = $this->categories[$item['category']];
            $district = $this->districts[$item['district']];
            $village = $this->villages["{$item['district']}:{$item['village']}"];

            $unit = $cat->route_by_village
                ? ($village->opdUnit ?? $this->units['DESA_UMUM'])
                : $cat->defaultOpdUnit;

            $reporter = $this->resolveReporter((string) $item['reporter']);
            $unitAdmin = $unitAdminByCode[$unit->code] ?? $this->users['admin.dpupr@pastara.id'];
            $isSecret = (bool) ($item['is_secret'] ?? false);
            $createdAt = $now->subHours((int) $item['age_hours']);

            $track = match ($status) {
                ReportStatus::BUDGET_SCHEDULED => ResolutionTrack::APBD,
                ReportStatus::ROUTED_TO_UNIT, ReportStatus::REJECTED => null,
                default => ResolutionTrack::OPERATIONAL,
            };

            $officer = null;
            if ($track === ResolutionTrack::OPERATIONAL) {
                $officerEmail = $item['officer'] ?? null;
                $officer = ($officerEmail !== null && isset($this->users[$officerEmail]))
                    ? $this->users[$officerEmail]
                    : ($defaultOfficerByUnit[$unit->code] ?? null);
            }

            $slaHours = $cat->default_sla_hours;
            $slaProfile = (string) ($item['sla_profile'] ?? 'normal');
            $isOverdue = ($slaProfile === 'overdue')
                && in_array($status, [ReportStatus::IN_PROGRESS, ReportStatus::REOPENED_BY_AUDIT], true);
            $isLate = $isOverdue || $status === ReportStatus::REOPENED_BY_AUDIT;

            $slaStarted = null;
            $slaCycleStarted = null;
            $slaDeadline = null;
            $slaPaused = null;
            $slaStopped = null;
            $slaWarningNotified = null;

            if ($track === ResolutionTrack::OPERATIONAL) {
                $slaStarted = $createdAt->addHours(2);
                $slaCycleStarted = $slaStarted;
                $slaDeadline = $slaStarted->addHours($slaHours);

                if (in_array($status, [ReportStatus::IN_PROGRESS, ReportStatus::REOPENED_BY_AUDIT], true)) {
                    $cycleHours = (int) ($item['reopen_sla_hours'] ?? $slaHours);
                    if ($slaProfile === 'green') {
                        $slaCycleStarted = $now->subHours((int) max(3, floor($cycleHours * 0.25)));
                        $slaDeadline = $slaCycleStarted->addHours($cycleHours);
                    } elseif ($slaProfile === 'yellow') {
                        $slaCycleStarted = $now->subHours((int) max(4, floor($cycleHours * 0.78)));
                        $slaDeadline = $slaCycleStarted->addHours($cycleHours);
                        $slaWarningNotified = $now->subHours(2);
                    } elseif ($slaProfile === 'overdue') {
                        $slaCycleStarted = $now->subHours($cycleHours + 14);
                        $slaDeadline = $now->subHours(14);
                        $slaWarningNotified = $now->subHours(20);
                    }
                    if ($status !== ReportStatus::REOPENED_BY_AUDIT) {
                        $slaStarted = $slaCycleStarted;
                    }
                } elseif (in_array($status, [ReportStatus::PENDING_CITIZEN_SIGN_OFF, ReportStatus::DISPUTED], true)) {
                    $slaPaused = $now->subHours(6);
                    $slaDeadline = $now->addHours((int) max(6, floor($slaHours * 0.35)));
                } elseif ($status->isFinal()) {
                    $slaStopped = $createdAt->addHours((int) max(6, floor($slaHours * 0.65)));
                    if ($slaStopped->greaterThan($now->subHours(2))) {
                        $slaStopped = $now->subHours(2);
                    }
                }
            }

            $signoffStarted = null;
            $signoffDeadline = null;
            if ($status === ReportStatus::PENDING_CITIZEN_SIGN_OFF) {
                $signoffStarted = $now->subHours(6);
                $signoffDeadline = $now->addHours(66);
            } elseif (in_array($status, [ReportStatus::DISPUTED, ReportStatus::VERIFIED_CLOSED, ReportStatus::AUTO_VERIFIED_CLOSED, ReportStatus::CLOSED_BY_AUDIT], true)) {
                $signoffStarted = ($slaStopped ?? $now->subHours(12))->subHours(8);
                $signoffDeadline = $signoffStarted->addHours(72);
            }

            $geotagWarning = (bool) ($item['geotag_warning'] ?? false);
            $geotagDistance = isset($item['geotag_distance_m'])
                ? (int) $item['geotag_distance_m']
                : (isset($item['after_media']) ? 24 : null);

            $isMilestoneOverdue = $status === ReportStatus::BUDGET_SCHEDULED
                && (bool) ($item['milestone_overdue'] ?? false);

            $report = Report::create([
                'ticket_code' => $item['code'],
                'reporter_id' => $reporter->id,
                'category_id' => $cat->id,
                'opd_unit_id' => $unit->id,
                'assigned_officer_id' => $officer?->id,
                'district_id' => $district->id,
                'village_id' => $village->id,
                'title' => $item['title'],
                'description_sanitized' => $item['description'],
                'latitude' => $item['lat'],
                'longitude' => $item['lng'],
                'address_detail' => $item['address'],
                'is_secret' => $isSecret,
                'secret_token_hash' => $isSecret
                    ? Report::hashSecretToken((string) ($item['secret_token'] ?? 'TKN-SIM-2027'))
                    : null,
                'resolution_track' => $track,
                'status' => $status,
                'current_cycle' => $status === ReportStatus::REOPENED_BY_AUDIT ? 2 : 1,
                'issue_type_snapshot' => $cat->issue_type,
                'duplicate_radius_snapshot_m' => $cat->duplicate_radius_m,
                'geotag_tolerance_snapshot_m' => $cat->geotag_tolerance_m,
                'sla_hours_snapshot' => $slaHours,
                'sla_started_at' => $slaStarted,
                'sla_cycle_started_at' => $slaCycleStarted,
                'sla_paused_at' => $slaPaused,
                'sla_deadline_at' => $slaDeadline,
                'sla_stopped_at' => $slaStopped,
                'sla_warning_notified_at' => $slaWarningNotified,
                'signoff_started_at' => $signoffStarted,
                'signoff_deadline_at' => $signoffDeadline,
                'is_sla_overdue' => $isOverdue,
                'is_milestone_overdue' => $isMilestoneOverdue,
                'is_late' => $isLate,
                'geotag_warning' => $geotagWarning,
                'geotag_distance_m' => $geotagDistance,
                'officer_action_note' => $item['officer_note'] ?? null,
                'rejection_reason_code' => $item['rejection_code'] ?? null,
                'rejection_note' => $item['rejection_note'] ?? null,
                'upvote_count' => 0,
                'created_at' => $createdAt,
                'updated_at' => $slaStopped ?? $signoffStarted ?? $createdAt->addHours(2),
            ]);

            $this->seededReports[$report->ticket_code] = $report;

            // Attach BEFORE photo
            $this->attachPhoto($report, $reporter, PhotoType::BEFORE, (string) $item['before_media'], 1, 1);

            // Attach optional PROGRESS photo
            if (! empty($item['with_progress_photo']) && isset($item['progress_media'])) {
                $this->attachPhoto($report, $officer ?? $unitAdmin, PhotoType::PROGRESS, (string) $item['progress_media'], 1, 1);
            }

            // Attach AFTER photo when evidence has been submitted
            if (isset($item['after_media'])) {
                $exifLat = $geotagWarning ? round((float) $item['lat'] + 0.0058, 7) : (float) $item['lat'];
                $exifLng = $geotagWarning ? round((float) $item['lng'] + 0.0022, 7) : (float) $item['lng'];
                $this->attachPhoto(
                    $report,
                    $officer ?? $unitAdmin,
                    PhotoType::AFTER,
                    (string) $item['after_media'],
                    1,
                    1,
                    $exifLat,
                    $exifLng,
                    $signoffStarted ?? $now->subHours(10),
                    $geotagDistance ?? 22,
                    $geotagWarning
                );
            }

            // Attach DISPUTE photo & Dispute record
            if (in_array($status, [ReportStatus::DISPUTED, ReportStatus::REOPENED_BY_AUDIT, ReportStatus::CLOSED_BY_AUDIT], true)) {
                $disputeMedia = (string) ($item['dispute_media'] ?? $item['before_media']);
                $this->attachPhoto($report, $reporter, PhotoType::DISPUTE, $disputeMedia, 1, 1);

                Dispute::create([
                    'report_id' => $report->id,
                    'cycle' => 1,
                    'raised_by_user_id' => $reporter->id,
                    'citizen_reason' => (string) ($item['dispute_reason'] ?? 'Hasil penanganan fisik di lokasi dinilai belum sesuai dengan kondisi yang dilaporkan.'),
                    'status' => match ($status) {
                        ReportStatus::DISPUTED => DisputeStatus::PENDING,
                        ReportStatus::REOPENED_BY_AUDIT => DisputeStatus::REOPENED,
                        default => DisputeStatus::CLOSED,
                    },
                    'auditor_id' => $status === ReportStatus::DISPUTED ? null : $auditor->id,
                    'audit_notes' => $status === ReportStatus::DISPUTED ? null : (string) ($item['audit_notes'] ?? 'Hasil pemeriksaan lapangan Inspektorat telah dicatat.'),
                    'reopen_sla_hours' => $status === ReportStatus::REOPENED_BY_AUDIT ? (int) ($item['reopen_sla_hours'] ?? 48) : null,
                    'resolved_at' => $status === ReportStatus::DISPUTED ? null : $now->subHours(12),
                ]);
            }

            // Attach BudgetSchedule + optional Milestone for Track 2 APBD
            if ($status === ReportStatus::BUDGET_SCHEDULED && isset($item['apbd'])) {
                $apbd = $item['apbd'];
                $hasDoc = ! empty($apbd['doc_path']);

                $schedule = BudgetSchedule::create([
                    'report_id' => $report->id,
                    'fiscal_year' => (int) $apbd['fiscal_year'],
                    'proposal_ref_number' => (string) $apbd['ref'],
                    'target_quarter' => (string) $apbd['quarter'],
                    'estimated_budget' => (float) $apbd['budget'],
                    'document_proof_path' => $apbd['doc_path'],
                    'document_due_at' => $isMilestoneOverdue ? $now->subDays(3) : $now->subDays(4),
                    'document_uploaded_at' => $hasDoc ? $now->subDays(7) : null,
                    'last_milestone_updated_at' => $isMilestoneOverdue ? $now->subDays(16) : $now->subDays(4),
                    'created_by_user_id' => $unitAdmin->id,
                ]);

                if (! empty($apbd['milestone_note'])) {
                    BudgetMilestone::create([
                        'budget_schedule_id' => $schedule->id,
                        'updated_by_user_id' => $unitAdmin->id,
                        'quarter_label' => (string) ($apbd['milestone_quarter'] ?? '2026-Q4'),
                        'progress_note' => (string) $apbd['milestone_note'],
                        'attachment_path' => $apbd['doc_path'],
                        'created_at' => $now->subDays(4),
                    ]);
                }
            }

            // Attach Micro-Rating for VERIFIED_CLOSED (unless intentionally left unrated for testing)
            if ($status === ReportStatus::VERIFIED_CLOSED && empty($item['unrated'])) {
                [$speedScore, $qualityScore, $comment] = $item['rating'] ?? [5, 5, 'Penanganan berjalan baik dan bukti perbaikan jelas.'];
                Rating::create([
                    'report_id' => $report->id,
                    'user_id' => $reporter->id,
                    'speed_score' => (int) $speedScore,
                    'physical_quality_score' => (int) $qualityScore,
                    'comment' => (string) $comment,
                    'created_at' => ($slaStopped ?? $now->subHours(6))->addHours(2),
                ]);
            }

            // Seed Upvotes & keep upvote_count strictly in sync with actual report_upvotes rows
            if (! $isSecret) {
                $desiredUpvotes = (int) ($item['upvotes'] ?? 0);
                $includeDemoWatcher = (bool) ($item['watched_by_demo'] ?? false);
                $actualCount = $this->seedExactUpvotes($report, $desiredUpvotes, $includeDemoWatcher);
                if ($actualCount > 0) {
                    $report->update(['upvote_count' => $actualCount]);
                }
            }

            // Seed complete chronological audit timeline for the ticket's lifecycle
            $this->seedLifecycleAuditLogs($report, $reporter, $unit, $unitAdmin, $officer, $auditor, $item, $createdAt);
        }
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function seedLifecycleAuditLogs(
        Report $report,
        User $reporter,
        OpdUnit $unit,
        User $unitAdmin,
        ?User $officer,
        User $auditor,
        array $item,
        CarbonImmutable $createdAt
    ): void {
        $status = $report->status;
        $this->appendAudit($report, $reporter, 'WARGA', null, AuditActionType::SUBMITTED, null, ReportStatus::SUBMITTED, 'Laporan warga diterima sistem PASTARA.', $createdAt);
        $this->appendAudit($report, null, 'SYSTEM', null, AuditActionType::ROUTED, ReportStatus::SUBMITTED, ReportStatus::ROUTED_TO_UNIT, "Dirutekan otomatis ke {$unit->name}.", $createdAt->addMinutes(2));

        if ($status === ReportStatus::ROUTED_TO_UNIT) {
            return;
        }

        if ($status === ReportStatus::REJECTED) {
            $reason = (string) ($item['rejection_note'] ?? 'Laporan tidak memenuhi kriteria penanganan.');
            $this->appendAudit($report, $unitAdmin, 'ADMIN_UNIT', $unit->name, AuditActionType::REJECTED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::REJECTED, $reason, $createdAt->addHours(4));

            return;
        }

        if ($status === ReportStatus::BUDGET_SCHEDULED) {
            $ref = (string) ($item['apbd']['ref'] ?? 'RKA-2027');
            $quarter = (string) ($item['apbd']['quarter'] ?? 'Q2');
            $this->appendAudit($report, $unitAdmin, 'ADMIN_UNIT', $unit->name, AuditActionType::BUDGET_SCHEDULED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::BUDGET_SCHEDULED, "Dijadwalkan ke Jalur 2 APBD 2027 {$quarter} ({$ref}).", $createdAt->addHours(12));

            if (! empty($item['apbd']['milestone_note'])) {
                $this->appendAudit($report, $unitAdmin, 'ADMIN_UNIT', $unit->name, AuditActionType::MILESTONE_UPDATED, ReportStatus::BUDGET_SCHEDULED, ReportStatus::BUDGET_SCHEDULED, (string) $item['apbd']['milestone_note'], $createdAt->addDays(4));
            } elseif ($report->is_milestone_overdue) {
                $this->appendAudit($report, null, 'SYSTEM', null, AuditActionType::MILESTONE_OVERDUE, ReportStatus::BUDGET_SCHEDULED, ReportStatus::BUDGET_SCHEDULED, 'Batas waktu unggah dokumen usulan RKA / milestone triwulanan telah terlewati.', $createdAt->addDays(10));
            }

            return;
        }

        // Operational Track 1 timeline
        $officerName = $officer?->name ?? 'Petugas Lapangan';
        $this->appendAudit($report, $unitAdmin, 'ADMIN_UNIT', $unit->name, AuditActionType::ASSIGNED, ReportStatus::ROUTED_TO_UNIT, ReportStatus::IN_PROGRESS, "Ditugaskan ke {$officerName} untuk penanganan lapangan.", $createdAt->addHours(2));

        if (! empty($item['progress_note'])) {
            $this->appendAudit($report, $officer, 'PETUGAS', $unit->name, AuditActionType::PROGRESS_NOTE, ReportStatus::IN_PROGRESS, ReportStatus::IN_PROGRESS, (string) $item['progress_note'], $createdAt->addHours(8));
        }

        if ($status === ReportStatus::IN_PROGRESS) {
            $profile = (string) ($item['sla_profile'] ?? 'normal');
            if ($profile === 'yellow') {
                $this->appendAudit($report, null, 'SYSTEM', null, AuditActionType::SLA_WARNING, ReportStatus::IN_PROGRESS, ReportStatus::IN_PROGRESS, 'SLA memasuki Zona Kuning (>= 70% batas waktu).', CarbonImmutable::now('UTC')->subHours(2));
            } elseif ($profile === 'overdue') {
                $this->appendAudit($report, null, 'SYSTEM', null, AuditActionType::SLA_OVERDUE, ReportStatus::IN_PROGRESS, ReportStatus::IN_PROGRESS, 'Batas waktu SLA operasional telah terlewati (Zona Merah).', CarbonImmutable::now('UTC')->subHours(12));
            }

            return;
        }

        // Evidence submitted -> PENDING_CITIZEN_SIGN_OFF
        $evidenceNote = (string) ($item['officer_note'] ?? 'Bukti foto perbaikan lapangan diunggah untuk konfirmasi warga.');
        $evidenceTime = $report->signoff_started_at ?? $createdAt->addHours(18);
        $this->appendAudit($report, $officer, 'PETUGAS', $unit->name, AuditActionType::EVIDENCE_SUBMITTED, ReportStatus::IN_PROGRESS, ReportStatus::PENDING_CITIZEN_SIGN_OFF, $evidenceNote, $evidenceTime);

        if ($status === ReportStatus::PENDING_CITIZEN_SIGN_OFF) {
            return;
        }

        if ($status === ReportStatus::VERIFIED_CLOSED) {
            $closedAt = $report->sla_stopped_at ?? $evidenceTime->addHours(4);
            $this->appendAudit($report, $reporter, 'WARGA', null, AuditActionType::CITIZEN_APPROVED, ReportStatus::PENDING_CITIZEN_SIGN_OFF, ReportStatus::VERIFIED_CLOSED, 'Pelapor memverifikasi dan menyetujui hasil perbaikan fisik di lapangan.', $closedAt);
            if (empty($item['unrated'])) {
                $this->appendAudit($report, $reporter, 'WARGA', null, AuditActionType::RATED, ReportStatus::VERIFIED_CLOSED, ReportStatus::VERIFIED_CLOSED, 'Pelapor memberikan penilaian kecepatan layanan dan mutu fisik perbaikan.', $closedAt->addHours(2));
            }

            return;
        }

        if ($status === ReportStatus::AUTO_VERIFIED_CLOSED) {
            $closedAt = $report->sla_stopped_at ?? $evidenceTime->addHours(72);
            $this->appendAudit($report, null, 'SYSTEM', null, AuditActionType::AUTO_VERIFIED, ReportStatus::PENDING_CITIZEN_SIGN_OFF, ReportStatus::AUTO_VERIFIED_CLOSED, 'Jendela konfirmasi warga 72 jam berakhir tanpa sanggahan; tiket disahkan otomatis.', $closedAt);

            return;
        }

        // Disputed / Reopened / Closed by Audit
        $disputeTime = $evidenceTime->addHours(6);
        $this->appendAudit($report, $reporter, 'WARGA', null, AuditActionType::CITIZEN_REJECTED, ReportStatus::PENDING_CITIZEN_SIGN_OFF, ReportStatus::DISPUTED, (string) ($item['dispute_reason'] ?? 'Pelapor menolak klaim perbaikan dan mengajukan sidang Inspektorat.'), $disputeTime);

        if ($status === ReportStatus::REOPENED_BY_AUDIT) {
            $this->appendAudit($report, $auditor, 'INSPEKTORAT', $this->units['INSPEKTORAT']->name, AuditActionType::AUDIT_REOPENED, ReportStatus::DISPUTED, ReportStatus::REOPENED_BY_AUDIT, (string) ($item['audit_notes'] ?? 'Inspektorat memerintahkan pengerjaan ulang (Siklus 2).'), $disputeTime->addHours(10));
        } elseif ($status === ReportStatus::CLOSED_BY_AUDIT) {
            $this->appendAudit($report, $auditor, 'INSPEKTORAT', $this->units['INSPEKTORAT']->name, AuditActionType::AUDIT_CLOSED, ReportStatus::DISPUTED, ReportStatus::CLOSED_BY_AUDIT, (string) ($item['audit_notes'] ?? 'Inspektorat menyatakan hasil perbaikan sah dan menutup tiket.'), $disputeTime->addHours(12));
        }
    }

    private function seedInitialNotifications(): void
    {
        $now = CarbonImmutable::now('UTC');

        $entries = [
            // Warga Demo notifications (mix of unread + read)
            [
                'user' => 'warga.demo@pastara.id',
                'ticket' => 'PST-ESCROW01',
                'type' => NotificationType::SIGN_OFF_REQUESTED,
                'message' => 'Petugas Dishub telah mengunggah bukti perbaikan untuk tiket PST-ESCROW01. Mohon konfirmasi dalam 72 jam.',
                'hours_ago' => 2,
                'read' => false,
            ],
            [
                'user' => 'warga.demo@pastara.id',
                'ticket' => 'PST-SADA2027',
                'type' => NotificationType::REPORT_APBD_SCHEDULED,
                'message' => 'DPUPR telah memperbarui milestone APBD 2027 Q2 (RKA-DPUPR-2027-014) pada tiket PST-SADA2027.',
                'hours_ago' => 26,
                'read' => false,
            ],
            [
                'user' => 'warga.demo@pastara.id',
                'ticket' => 'PST-SIM00010',
                'type' => NotificationType::REPORT_CLOSED,
                'message' => 'Tiket PST-SIM00010 telah disahkan tuntas. Anda dapat memberikan penilaian mutu fisik perbaikan.',
                'hours_ago' => 48,
                'read' => true,
            ],
            // Admin DPUPR
            [
                'user' => 'admin.dpupr@pastara.id',
                'ticket' => 'PST-SIM00001',
                'type' => NotificationType::REPORT_ROUTED,
                'message' => 'Laporan baru PST-SIM00001 (Drainase Pasar Sidareja) masuk ke kotak masuk DPUPR.',
                'hours_ago' => 3,
                'read' => false,
            ],
            [
                'user' => 'admin.dpupr@pastara.id',
                'ticket' => 'PST-SIM00029',
                'type' => NotificationType::APBD_MILESTONE_OVERDUE,
                'message' => 'Dokumen bukti usulan RKA pada tiket PST-SIM00029 telah melewati batas 7 hari kerja.',
                'hours_ago' => 14,
                'read' => false,
            ],
            // Admin Dishub
            [
                'user' => 'admin.dishub@pastara.id',
                'ticket' => 'PST-SIM00005',
                'type' => NotificationType::REPORT_ROUTED,
                'message' => 'Laporan baru PST-SIM00005 (Rambu Tikungan Gumilir) menunggu disposisi petugas.',
                'hours_ago' => 26,
                'read' => false,
            ],
            // Admin DLH
            [
                'user' => 'admin.dlh@pastara.id',
                'ticket' => 'PST-SIM00012',
                'type' => NotificationType::SLA_OVERDUE_RED,
                'message' => 'Tiket PST-SIM00012 (Tumpukan Sampah Kel. Donan) telah melewati batas waktu SLA 48 jam.',
                'hours_ago' => 10,
                'read' => false,
            ],
            // Admin Desa Sadabumi
            [
                'user' => 'admin.sadabumi@pastara.id',
                'ticket' => 'PST-SIM00002',
                'type' => NotificationType::REPORT_ROUTED,
                'message' => 'Laporan warga PST-SIM00002 (Paving Gang Melati RT 03) masuk ke kotak masuk Desa Sadabumi.',
                'hours_ago' => 7,
                'read' => false,
            ],
            // Petugas Lapangan
            [
                'user' => 'petugas.dpupr@pastara.id',
                'ticket' => 'PST-SIM00024',
                'type' => NotificationType::AUDIT_DECISION_MADE,
                'message' => 'Inspektorat membuka ulang tiket PST-SIM00024 (Siklus 2) dengan batas pengerjaan 48 jam.',
                'hours_ago' => 12,
                'read' => false,
            ],
            [
                'user' => 'petugas.dishub@pastara.id',
                'ticket' => 'PST-SIM00011',
                'type' => NotificationType::SLA_WARNING_YELLOW,
                'message' => 'Tugas PST-SIM00011 (Lampu PJU Adipala) memasuki Zona Kuning SLA (>= 70%).',
                'hours_ago' => 2,
                'read' => false,
            ],
            [
                'user' => 'petugas.dlh@pastara.id',
                'ticket' => 'PST-DUPL0001',
                'type' => NotificationType::SLA_WARNING_YELLOW,
                'message' => 'Tugas PST-DUPL0001 (Sampah Liar Jeruklegi) memasuki Zona Kuning SLA.',
                'hours_ago' => 4,
                'read' => false,
            ],
            // Auditor Inspektorat
            [
                'user' => 'auditor.inspektorat@pastara.id',
                'ticket' => 'PST-VETO0001',
                'type' => NotificationType::DISPUTE_RAISED,
                'message' => 'Sanggahan warga dengan peringatan geotag 620 m pada PST-VETO0001 menunggu putusan sidang.',
                'hours_ago' => 24,
                'read' => false,
            ],
            [
                'user' => 'auditor.inspektorat@pastara.id',
                'ticket' => 'PST-SIM00021',
                'type' => NotificationType::DISPUTE_RAISED,
                'message' => 'Sanggahan warga dengan peringatan geotag 780 m pada PST-SIM00021 (Pasar Bantarsari) menunggu sidang.',
                'hours_ago' => 16,
                'read' => false,
            ],
        ];

        foreach ($entries as $entry) {
            $user = $this->users[$entry['user']] ?? null;
            $report = $this->seededReports[$entry['ticket']] ?? null;
            if ($user === null || $report === null) {
                continue;
            }

            /** @var NotificationType $type */
            $type = $entry['type'];
            $createdAt = $now->subHours((int) $entry['hours_ago']);

            Notification::create([
                'user_id' => $user->id,
                'report_id' => $report->id,
                'type' => $type,
                'title' => $type->defaultTitle(),
                'message' => $entry['message'],
                'read_at' => ! empty($entry['read']) ? $createdAt->addHours(1) : null,
                'created_at' => $createdAt,
            ]);
        }
    }

    private function resolveReporter(string $spec): User
    {
        if (str_starts_with($spec, 'sim:')) {
            $idx = (int) substr($spec, 4);

            return $this->simCitizens[$idx % count($this->simCitizens)];
        }

        return $this->users[$spec] ?? $this->users['warga.demo@pastara.id'];
    }

    private function attachPhoto(
        Report $report,
        User $uploader,
        PhotoType $type,
        string $mediaKey,
        int $cycle,
        int $sequence,
        ?float $exifLat = null,
        ?float $exifLng = null,
        ?CarbonInterface $exifTakenAt = null,
        ?int $distanceM = null,
        bool $geotagWarning = false
    ): void {
        $media = $this->mediaMap[$mediaKey] ?? $this->mediaMap['seed-before'];

        ReportPhoto::create([
            'report_id' => $report->id,
            'uploaded_by_user_id' => $uploader->id,
            'photo_type' => $type,
            'cycle' => $cycle,
            'sequence' => $sequence,
            'file_path' => $media['file'],
            'thumbnail_path' => $media['thumb'],
            'exif_latitude' => $exifLat,
            'exif_longitude' => $exifLng,
            'exif_taken_at' => $exifTakenAt,
            'distance_from_report_m' => $distanceM,
            'has_geotag_warning' => $geotagWarning,
            'created_at' => now('UTC'),
        ]);
    }

    private function seedUpvotes(Report $report, int $count, bool $skipFirst = false): void
    {
        $offset = $skipFirst ? 1 : 0;
        for ($j = 0; $j < $count; $j++) {
            $citizen = $this->simCitizens[($j + $offset) % count($this->simCitizens)] ?? null;
            if ($citizen === null || $citizen->id === $report->reporter_id) {
                continue;
            }

            ReportUpvote::firstOrCreate(
                ['report_id' => $report->id, 'user_id' => $citizen->id],
                ['is_watching' => true]
            );
        }
    }

    private function seedExactUpvotes(Report $report, int $desiredCount, bool $includeDemoWatcher): int
    {
        $inserted = 0;

        if ($includeDemoWatcher) {
            $demo = $this->users['warga.demo@pastara.id'];
            if ($demo->id !== $report->reporter_id) {
                ReportUpvote::firstOrCreate(
                    ['report_id' => $report->id, 'user_id' => $demo->id],
                    ['is_watching' => true]
                );
                $inserted++;
            }
        }

        $target = min($desiredCount, count($this->simCitizens));
        foreach ($this->simCitizens as $citizen) {
            if ($inserted >= $target) {
                break;
            }
            if ($citizen->id === $report->reporter_id) {
                continue;
            }

            ReportUpvote::firstOrCreate(
                ['report_id' => $report->id, 'user_id' => $citizen->id],
                ['is_watching' => true]
            );
            $inserted++;
        }

        return $inserted;
    }

    private function appendAudit(
        Report $report,
        ?User $actor,
        string $actorRole,
        ?string $actorUnitName,
        AuditActionType $actionType,
        ?ReportStatus $fromStatus,
        ?ReportStatus $toStatus,
        string $note,
        CarbonInterface $createdAt
    ): void {
        AuditLog::create([
            'report_id' => $report->id,
            'actor_user_id' => $actor?->id,
            'actor_role' => $actorRole,
            'actor_unit_name' => $actorUnitName,
            'action_type' => $actionType,
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'note' => $note,
            'is_public_visible' => $actionType->isPublicVisible(),
            'created_at' => $createdAt,
        ]);
    }
}
