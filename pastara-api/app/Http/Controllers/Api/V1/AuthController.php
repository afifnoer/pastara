<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\UpdateAvatarRequest;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\Notification;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\WebpEncoder;
use Intervention\Image\ImageManager;
use Laravel\Sanctum\PersonalAccessToken;
use RuntimeException;
use Throwable;

class AuthController extends Controller
{
    /**
     * Pre-computed bcrypt hash used to equalize login response latency when an email does not exist (SR-004).
     */
    private const DUMMY_PASSWORD_HASH = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'],
            'role' => UserRole::WARGA,
            'is_active' => true,
        ]);

        $token = $user->createToken('auth-token')->plainTextToken;

        return ApiResponse::success([
            'token' => $token,
            'user' => new UserResource($user),
        ], status: 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $driver = DB::connection()->getDriverName();
        $userQuery = User::query()->with('opdUnit');
        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            $userQuery->whereRaw('BINARY email = ?', [$validated['email']]);
        } else {
            $userQuery->where('email', $validated['email']);
        }

        $user = $userQuery->first();
        $emailMatches = $user !== null && hash_equals($user->email, $validated['email']);
        $passwordMatches = Hash::check($validated['password'], $emailMatches ? $user->password : self::DUMMY_PASSWORD_HASH);

        if (! $emailMatches || ! $passwordMatches || ! $user->is_active) {
            Log::channel('security')->warning('Failed login attempt', [
                'email' => $validated['email'],
                'ip' => $request->ip(),
                'reason' => $emailMatches && ! $user->is_active ? 'inactive_account' : 'invalid_credentials',
            ]);

            return ApiResponse::error('UNAUTHENTICATED', 'Email atau password salah.', 401);
        }

        return ApiResponse::success([
            'token' => $user->createToken('auth-token')->plainTextToken,
            'user' => new UserResource($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return ApiResponse::success([
            'message' => 'Berhasil keluar dari sesi.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->loadMissing('opdUnit');

        $unreadCount = Notification::query()
            ->where('user_id', $user->id)
            ->whereNull('read_at')
            ->count();

        return ApiResponse::success([
            'user' => new UserResource($user),
            'unread_notifications_count' => $unreadCount,
        ]);
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $validated = $request->validated();

        $attributes = ['name' => $validated['name']];
        if (array_key_exists('phone', $validated)) {
            $attributes['phone'] = $validated['phone'];
        }

        $user->update($attributes);
        $user->loadMissing('opdUnit');

        return ApiResponse::success(new UserResource($user));
    }

    public function updateAvatar(UpdateAvatarRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $file = $request->file('avatar');
        $realPath = $file->getRealPath() ?: $file->getPathname();

        try {
            $manager = new ImageManager(Driver::class);
            $image = $manager->decodePath($realPath);
            $image->orient();
            $image->scaleDown(width: 384, height: 384);
            $encoded = $image->encode(new WebpEncoder(quality: 82));
        } catch (Throwable) {
            throw ValidationException::withMessages([
                'avatar' => ['Berkas gambar rusak atau tidak dapat diproses. Gunakan gambar JPG, PNG, atau WebP yang valid.'],
            ]);
        }

        $newPath = sprintf('avatars/%d/%s.webp', $user->id, (string) Str::uuid());
        $disk = Storage::disk('public');

        if (! $disk->put($newPath, $encoded->toString())) {
            throw new RuntimeException('Gagal menyimpan berkas foto profil ke penyimpanan publik.');
        }

        $oldPath = null;

        try {
            $lockedUser = DB::transaction(function () use ($user, $newPath, &$oldPath): User {
                /** @var User $locked */
                $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
                $oldPath = $locked->avatar_path;
                $locked->update(['avatar_path' => $newPath]);

                return $locked;
            });
        } catch (Throwable $e) {
            $disk->delete($newPath);
            throw $e;
        }

        if ($oldPath !== null && $oldPath !== '' && $oldPath !== $newPath) {
            $disk->delete($oldPath);
        }

        $lockedUser->loadMissing('opdUnit');

        return ApiResponse::success(new UserResource($lockedUser));
    }

    public function deleteAvatar(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $oldPath = null;

        $lockedUser = DB::transaction(function () use ($user, &$oldPath): User {
            /** @var User $locked */
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $oldPath = $locked->avatar_path;

            if ($oldPath !== null && $oldPath !== '') {
                $locked->update(['avatar_path' => null]);
            }

            return $locked;
        });

        if ($oldPath !== null && $oldPath !== '') {
            Storage::disk('public')->delete($oldPath);
        }

        $lockedUser->loadMissing('opdUnit');

        return ApiResponse::success(new UserResource($lockedUser));
    }

    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $currentToken = $user->currentAccessToken();

        DB::transaction(function () use ($user, $request, $currentToken): void {
            $user->update([
                'password' => $request->validated('password'),
            ]);

            $query = $user->tokens();
            if ($currentToken instanceof PersonalAccessToken) {
                $query->where('id', '!=', $currentToken->id);
            }
            $query->delete();
        });

        return ApiResponse::success([
            'message' => 'Kata sandi berhasil diperbarui.',
        ]);
    }
}
