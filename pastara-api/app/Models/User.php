<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'phone',
        'avatar_path',
        'role',
        'opd_unit_id',
        'is_active',
    ];

    protected $attributes = [
        'role' => UserRole::WARGA->value,
        'is_active' => true,
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'immutable_datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_active' => 'boolean',
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function opdUnit(): BelongsTo
    {
        return $this->belongsTo(OpdUnit::class);
    }

    public function reportedTickets(): HasMany
    {
        return $this->hasMany(Report::class, 'reporter_id');
    }

    public function assignedTasks(): HasMany
    {
        return $this->hasMany(Report::class, 'assigned_officer_id');
    }

    public function upvotes(): HasMany
    {
        return $this->hasMany(ReportUpvote::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }

    public function uploadedPhotos(): HasMany
    {
        return $this->hasMany(ReportPhoto::class, 'uploaded_by_user_id');
    }

    public function createdBudgetSchedules(): HasMany
    {
        return $this->hasMany(BudgetSchedule::class, 'created_by_user_id');
    }

    public function updatedBudgetMilestones(): HasMany
    {
        return $this->hasMany(BudgetMilestone::class, 'updated_by_user_id');
    }

    public function raisedDisputes(): HasMany
    {
        return $this->hasMany(Dispute::class, 'raised_by_user_id');
    }

    public function auditedDisputes(): HasMany
    {
        return $this->hasMany(Dispute::class, 'auditor_id');
    }

    public function ratings(): HasMany
    {
        return $this->hasMany(Rating::class);
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'actor_user_id');
    }
}
