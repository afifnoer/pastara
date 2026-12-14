<?php

declare(strict_types=1);

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\User;
use Database\Seeders\CilacapSimulationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

it('registers a citizen account, forces WARGA role against injection, and rejects duplicate email (TC-F-01, TC-SEC-04)', function (): void {
    $response = $this->postJson('/api/v1/auth/register', [
        'name' => 'Budi Santoso',
        'email' => 'Budi.Santoso@Pastara.id',
        'phone' => '081234567890',
        'password' => 'Pastara2027!',
        'password_confirmation' => 'Pastara2027!',
        'role' => 'SUPER_ADMIN',
        'opd_unit_id' => 1,
    ]);

    $response->assertStatus(201)
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.user.role', UserRole::WARGA->value)
        ->assertJsonPath('data.user.email', 'budi.santoso@pastara.id')
        ->assertJsonPath('data.user.opd_unit_id', null)
        ->assertJsonStructure(['success', 'server_time', 'data' => ['token', 'user']]);

    $this->postJson('/api/v1/auth/register', [
        'name' => 'Budi Duplikat',
        'email' => 'budi.santoso@pastara.id',
        'password' => 'Pastara2027!',
        'password_confirmation' => 'Pastara2027!',
    ])
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonPath('error.fields.email.0', 'Email sudah terdaftar.');
});

it('authenticates valid users, rejects wrong password or inactive accounts, and enforces 5/min login throttle (TC-F-02)', function (): void {
    $this->seed(CilacapSimulationSeeder::class);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'admin.dpupr@pastara.id',
        'password' => 'Pastara2027!',
    ])
        ->assertStatus(200)
        ->assertJsonPath('data.user.role', UserRole::ADMIN_UNIT->value)
        ->assertJsonPath('data.user.opd_unit.code', 'DPUPR');

    $inactive = User::where('email', 'admin.dlh@pastara.id')->firstOrFail();
    $inactive->update(['is_active' => false]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'admin.dlh@pastara.id',
        'password' => 'Pastara2027!',
    ])
        ->assertStatus(401)
        ->assertJsonPath('error.code', 'UNAUTHENTICATED')
        ->assertJsonPath('error.message', 'Email atau password salah.');

    // 5 failed attempts allowed, 6th triggers HTTP 429
    for ($i = 1; $i <= 5; $i++) {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'bruteforce@pastara.id',
            'password' => 'SalahTerus123',
        ])->assertStatus(401);
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'bruteforce@pastara.id',
        'password' => 'SalahTerus123',
    ])
        ->assertStatus(429)
        ->assertJsonPath('error.code', 'TOO_MANY_REQUESTS');
});

it('supports /auth/me with unread count, profile update without role escalation, password change revoking other tokens, and logout', function (): void {
    $user = User::create([
        'name' => 'Warga Awal',
        'email' => 'warga.profile@pastara.id',
        'phone' => '081200001111',
        'password' => 'Pastara2027!',
        'role' => UserRole::WARGA,
    ]);

    Notification::create([
        'user_id' => $user->id,
        'type' => NotificationType::REPORT_ROUTED,
        'title' => 'Info',
        'message' => 'Notifikasi 1 belum dibaca',
        'created_at' => now('UTC'),
    ]);

    $tokenOtherDevice = $user->createToken('device-1')->plainTextToken;
    $tokenCurrentDevice = $user->createToken('device-2')->plainTextToken;

    $this->withHeader('Authorization', "Bearer {$tokenCurrentDevice}")
        ->getJson('/api/v1/auth/me')
        ->assertStatus(200)
        ->assertJsonPath('data.user.email', 'warga.profile@pastara.id')
        ->assertJsonPath('data.unread_notifications_count', 1);

    $this->withHeader('Authorization', "Bearer {$tokenCurrentDevice}")
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Warga Terbarui',
            'phone' => '+6281234567899',
            'role' => 'SUPER_ADMIN',
            'email' => 'hacked@pastara.id',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.name', 'Warga Terbarui')
        ->assertJsonPath('data.phone', '+6281234567899')
        ->assertJsonPath('data.role', 'WARGA')
        ->assertJsonPath('data.email', 'warga.profile@pastara.id');

    $this->withHeader('Authorization', "Bearer {$tokenCurrentDevice}")
        ->putJson('/api/v1/auth/password', [
            'current_password' => 'Pastara2027!',
            'password' => 'BaruAman2027!',
            'password_confirmation' => 'BaruAman2027!',
        ])
        ->assertStatus(200);

    $user->refresh();
    expect(Hash::check('BaruAman2027!', $user->password))->toBeTrue()
        ->and($user->tokens()->count())->toBe(1);

    // Other device token was revoked (401)
    app('auth')->forgetGuards();
    $this->withHeader('Authorization', "Bearer {$tokenOtherDevice}")
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401);

    // Current device token still works, then logout revokes it
    app('auth')->forgetGuards();
    $this->withHeader('Authorization', "Bearer {$tokenCurrentDevice}")
        ->postJson('/api/v1/auth/logout')
        ->assertStatus(200);

    app('auth')->forgetGuards();
    $this->withHeader('Authorization', "Bearer {$tokenCurrentDevice}")
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401);
});

it('rejects wrong password on active user, expires Sanctum tokens after 24 hours, and hashes registered passwords (TC-F-02, TC-SEC-11, AC-001)', function (): void {
    $this->seed(CilacapSimulationSeeder::class);

    // Active user with wrong password returns uniform 401
    $this->postJson('/api/v1/auth/login', [
        'email' => 'admin.dpupr@pastara.id',
        'password' => 'PasswordSalah999!',
    ])->assertStatus(401)
        ->assertJsonPath('error.code', 'UNAUTHENTICATED')
        ->assertJsonPath('error.message', 'Email atau password salah.');

    // Registered password is stored hashed and issued token works on /auth/me then expires after 24h
    $reg = $this->postJson('/api/v1/auth/register', [
        'name' => 'Warga Expiry',
        'email' => 'warga.expiry@pastara.id',
        'password' => 'Pastara2027!',
        'password_confirmation' => 'Pastara2027!',
    ])->assertStatus(201);

    $createdUser = User::where('email', 'warga.expiry@pastara.id')->firstOrFail();
    expect($createdUser->password)->not->toBe('Pastara2027!')
        ->and(Hash::check('Pastara2027!', $createdUser->password))->toBeTrue();

    $token = (string) $reg->json('data.token');
    $this->withHeader('Authorization', "Bearer {$token}")
        ->getJson('/api/v1/auth/me')
        ->assertStatus(200);

    // Advance clock past 24 hours (1440 minutes) -> token expired (401)
    $this->travel(25)->hours();
    app('auth')->forgetGuards();

    $this->withHeader('Authorization', "Bearer {$token}")
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401)
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

it('enforces strict case-sensitive email matching against database values on login', function (): void {
    $this->seed(CilacapSimulationSeeder::class);

    // Lowercase email in DB rejects capitalized variants
    $this->postJson('/api/v1/auth/login', [
        'email' => 'Admin.dpupr@pastara.id',
        'password' => 'Pastara2027!',
    ])
        ->assertStatus(401)
        ->assertJsonPath('error.code', 'UNAUTHENTICATED')
        ->assertJsonPath('error.message', 'Email atau password salah.');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'ADMIN.DPUPR@PASTARA.ID',
        'password' => 'Pastara2027!',
    ])
        ->assertStatus(401)
        ->assertJsonPath('error.code', 'UNAUTHENTICATED')
        ->assertJsonPath('error.message', 'Email atau password salah.');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'admin.dpupr@pastara.id',
        'password' => 'Pastara2027!',
    ])->assertStatus(200);

    // Mixed-case email stored directly in DB requires exact case match
    User::create([
        'name' => 'Warga Kapital',
        'email' => 'Mixed.Case@Pastara.id',
        'password' => 'Pastara2027!',
        'role' => UserRole::WARGA,
        'is_active' => true,
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'mixed.case@pastara.id',
        'password' => 'Pastara2027!',
    ])
        ->assertStatus(401)
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'Mixed.Case@Pastara.id',
        'password' => 'Pastara2027!',
    ])
        ->assertStatus(200)
        ->assertJsonPath('data.user.email', 'Mixed.Case@Pastara.id');
});

it('uploads, replaces, serves in /auth/me, and deletes profile avatar stored in database and public storage', function (): void {
    Storage::fake('public');

    $user = User::create([
        'name' => 'Warga Avatar Uji',
        'email' => 'avatar.uji@pastara.id',
        'password' => 'Pastara2027!',
        'role' => UserRole::WARGA,
        'is_active' => true,
    ]);

    // 1. Upload first avatar -> saved as WebP in storage + avatar_path in DB
    $first = $this->actingAs($user, 'sanctum')
        ->post('/api/v1/auth/avatar', [
            'avatar' => UploadedFile::fake()->image('avatar-1.jpg', 600, 600),
        ], ['Accept' => 'application/json']);

    $first->assertStatus(200)
        ->assertJsonPath('success', true);

    $user->refresh();
    $firstPath = $user->avatar_path;
    expect($firstPath)->not->toBeNull()
        ->and($firstPath)->toEndWith('.webp')
        ->and(Storage::disk('public')->exists((string) $firstPath))->toBeTrue()
        ->and((string) $first->json('data.avatar_url'))->toContain('/storage/avatars/');

    // 2. GET /auth/me returns persisted avatar_url
    $this->actingAs($user, 'sanctum')
        ->getJson('/api/v1/auth/me')
        ->assertStatus(200)
        ->assertJsonPath('data.user.avatar_url', Storage::disk('public')->url((string) $firstPath));

    // 3. Replace avatar -> deletes old file and persists new path
    $second = $this->actingAs($user, 'sanctum')
        ->post('/api/v1/auth/avatar', [
            'avatar' => UploadedFile::fake()->image('avatar-2.png', 400, 400),
        ], ['Accept' => 'application/json']);

    $second->assertStatus(200);
    $user->refresh();
    $secondPath = $user->avatar_path;
    expect($secondPath)->not->toBe($firstPath)
        ->and(Storage::disk('public')->exists((string) $firstPath))->toBeFalse()
        ->and(Storage::disk('public')->exists((string) $secondPath))->toBeTrue();

    // 4. Delete avatar -> clears avatar_path in DB and deletes file
    $this->actingAs($user, 'sanctum')
        ->deleteJson('/api/v1/auth/avatar')
        ->assertStatus(200)
        ->assertJsonPath('data.avatar_url', null);

    $user->refresh();
    expect($user->avatar_path)->toBeNull()
        ->and(Storage::disk('public')->exists((string) $secondPath))->toBeFalse();

    // 5. Idempotent delete when avatar is already null -> 200
    $this->actingAs($user, 'sanctum')
        ->deleteJson('/api/v1/auth/avatar')
        ->assertStatus(200)
        ->assertJsonPath('data.avatar_url', null);
});

it('rejects unauthenticated, spoofed/non-image, and oversized avatar uploads', function (): void {
    Storage::fake('public');

    // 1. Unauthenticated -> 401
    $this->postJson('/api/v1/auth/avatar', [])->assertStatus(401);
    $this->deleteJson('/api/v1/auth/avatar')->assertStatus(401);

    $user = User::create([
        'name' => 'Warga Avatar Negatif',
        'email' => 'avatar.negatif@pastara.id',
        'password' => 'Pastara2027!',
        'role' => UserRole::WARGA,
        'is_active' => true,
    ]);

    // 2. Missing file -> 422
    $this->actingAs($user, 'sanctum')
        ->post('/api/v1/auth/avatar', [], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['avatar']]]);

    // 3. Spoofed PHP payload with .jpg extension -> 422
    $spoofed = UploadedFile::fake()->createWithContent('shell.jpg', '<?php echo "hacked"; ?>');
    $this->actingAs($user, 'sanctum')
        ->post('/api/v1/auth/avatar', ['avatar' => $spoofed], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['avatar']]]);

    // 4. Oversized file (> 2048 KB) -> 422
    $oversized = UploadedFile::fake()->image('huge.jpg', 100, 100)->size(2500);
    $this->actingAs($user, 'sanctum')
        ->post('/api/v1/auth/avatar', ['avatar' => $oversized], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonStructure(['error' => ['fields' => ['avatar']]]);

    $user->refresh();
    expect($user->avatar_path)->toBeNull();
});
