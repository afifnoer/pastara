<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\PhotoType;
use App\Enums\ReportStatus;
use App\Models\Category;
use App\Models\District;
use App\Models\OpdUnit;
use App\Models\Report;
use App\Models\Village;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Storage;

class PublicPortalService
{
    /**
     * Full relation graph needed by PublicReportResource without triggering lazy loading.
     *
     * @var list<string>
     */
    private const DETAIL_RELATIONS = [
        'reporter',
        'category',
        'opdUnit',
        'assignedOfficer',
        'district',
        'village',
        'photos',
        'budgetSchedule.milestones.updater',
        'disputes',
        'rating',
        'auditLogs',
    ];

    public function __construct(
        private readonly SlaEngineService $slaEngine,
        private readonly ScorecardCalculatorService $scorecardCalculator,
    ) {}

    /**
     * Return active reference master data for public portal filters and report submission forms.
     *
     * @return array<string, mixed>
     */
    public function getReferenceData(): array
    {
        $categories = Category::query()
            ->active()
            ->orderBy('code')
            ->get([
                'id',
                'code',
                'name',
                'short_name',
                'description',
                'default_opd_unit_id',
                'route_by_district',
                'default_sla_hours',
                'issue_type',
                'duplicate_radius_m',
                'geotag_tolerance_m',
                'recommend_secret',
            ])
            ->map(static fn (Category $cat): array => [
                'id' => $cat->id,
                'code' => $cat->code,
                'name' => $cat->name,
                'short_name' => $cat->short_name ?? $cat->name,
                'description' => $cat->description,
                'default_opd_unit_id' => $cat->default_opd_unit_id,
                'route_by_district' => $cat->route_by_district,
                'default_sla_hours' => $cat->default_sla_hours,
                'issue_type' => $cat->issue_type->value,
                'duplicate_radius_m' => $cat->duplicate_radius_m,
                'geotag_tolerance_m' => $cat->geotag_tolerance_m,
                'recommend_secret' => $cat->recommend_secret,
            ])
            ->values()
            ->all();

        $opdUnits = OpdUnit::query()
            ->active()
            ->orderBy('id')
            ->get(['id', 'code', 'name', 'level', 'description']);

        $districts = District::query()
            ->orderBy('name')
            ->get(['id', 'code', 'opd_unit_id', 'name', 'latitude', 'longitude']);

        $villages = Village::query()
            ->orderBy('name')
            ->get(['id', 'district_id', 'name', 'type']);

        return [
            'categories' => $categories,
            'opd_units' => $opdUnits,
            'districts' => $districts,
            'villages' => $villages,
            'cilacap_bounds' => config('pastara.cilacap'),
        ];
    }

    /**
     * Return public map markers, strictly excluding secret reports (Hukum 4 — BR-026).
     *
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function getMapMarkers(array $filters, ?int $viewerId = null): array
    {
        $query = Report::query()
            ->select([
                'id',
                'reporter_id',
                'ticket_code',
                'title',
                'status',
                'latitude',
                'longitude',
                'address_detail',
                'upvote_count',
                'sla_cycle_started_at',
                'sla_paused_at',
                'sla_deadline_at',
                'is_sla_overdue',
                'is_milestone_overdue',
                'category_id',
                'opd_unit_id',
                'district_id',
                'created_at',
            ])
            ->with([
                'category:id,code,name,issue_type',
                'opdUnit:id,code,name',
                'district:id,name',
                'photos' => static fn ($q) => $q
                    ->whereIn('photo_type', [PhotoType::BEFORE->value, PhotoType::AFTER->value])
                    ->select(['id', 'report_id', 'photo_type', 'cycle', 'sequence', 'file_path', 'thumbnail_path']),
            ])
            ->where('is_secret', false);

        if ($viewerId !== null) {
            $query->withExists([
                'upvotes as has_upvoted' => static fn (Builder $q): Builder => $q->where('user_id', $viewerId),
            ]);
        }

        $this->applyPublicFilters($query, $filters);

        if (! empty($filters['bbox'])) {
            $parts = array_map('floatval', explode(',', (string) $filters['bbox']));
            if (count($parts) === 4) {
                [$minLat, $minLng, $maxLat, $maxLng] = $parts;
                $query->whereBetween('latitude', [min($minLat, $maxLat), max($minLat, $maxLat)])
                    ->whereBetween('longitude', [min($minLng, $maxLng), max($minLng, $maxLng)]);
            }
        }

        return $query
            ->orderByDesc('created_at')
            ->limit(1000)
            ->get()
            ->map(function (Report $report) use ($viewerId): array {
                $firstBefore = $report->photos
                    ->where('photo_type', PhotoType::BEFORE)
                    ->sortBy(['cycle', 'sequence'])
                    ->first();

                return [
                    'id' => $report->id,
                    'ticket_code' => $report->ticket_code,
                    'title' => $report->title,
                    'status' => $report->status->value,
                    'status_label' => $report->status->label(),
                    'status_badge_color' => $report->status->badgeColor(),
                    'latitude' => (float) $report->latitude,
                    'longitude' => (float) $report->longitude,
                    'address_detail' => $report->address_detail,
                    'thumbnail_url' => $firstBefore !== null
                        ? Storage::disk('public')->url($firstBefore->thumbnail_path)
                        : null,
                    'upvote_count' => $report->upvote_count,
                    'has_upvoted' => (bool) ($report->getAttribute('has_upvoted') ?? false),
                    'is_own_report' => $viewerId !== null && (int) $report->reporter_id === $viewerId,
                    'sla_zone' => $this->slaEngine->calculateZone($report)->value,
                    'sla_remaining_seconds' => $this->slaEngine->remainingSeconds($report),
                    'is_sla_overdue' => $report->is_sla_overdue,
                    'is_milestone_overdue' => $report->is_milestone_overdue,
                    'category' => $report->category !== null ? [
                        'id' => $report->category->id,
                        'code' => $report->category->code,
                        'name' => $report->category->name,
                        'issue_type' => $report->category->issue_type->value,
                    ] : null,
                    'opd_unit' => $report->opdUnit !== null ? [
                        'id' => $report->opdUnit->id,
                        'code' => $report->opdUnit->code,
                        'name' => $report->opdUnit->name,
                    ] : null,
                    'district' => $report->district !== null ? [
                        'id' => $report->district->id,
                        'name' => $report->district->name,
                    ] : null,
                    'created_at' => $report->created_at?->toIso8601ZuluString(),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Browse paginated public (non-secret) reports with search, filters, and sort options.
     *
     * @param  array<string, mixed>  $filters
     */
    public function browseReports(array $filters, ?int $viewerId = null): LengthAwarePaginator
    {
        $query = Report::query()
            ->with([
                'category',
                'opdUnit',
                'district',
                'village',
                'photos' => static fn ($q) => $q
                    ->whereIn('photo_type', [PhotoType::BEFORE->value, PhotoType::AFTER->value])
                    ->select(['id', 'report_id', 'photo_type', 'cycle', 'sequence', 'file_path', 'thumbnail_path']),
            ])
            ->where('is_secret', false);

        if ($viewerId !== null) {
            $query->withExists([
                'upvotes as has_upvoted' => static fn (Builder $q): Builder => $q->where('user_id', $viewerId),
            ]);
        }

        $this->applyPublicFilters($query, $filters);

        $sort = (string) ($filters['sort'] ?? 'latest');
        match ($sort) {
            'upvotes' => $query->orderByDesc('upvote_count')->orderByDesc('created_at')->orderByDesc('id'),
            'sla' => $query->orderByRaw(
                'CASE WHEN status IN (?, ?) THEN 0 ELSE 1 END ASC',
                [ReportStatus::IN_PROGRESS->value, ReportStatus::REOPENED_BY_AUDIT->value]
            )
                ->orderByDesc('is_sla_overdue')
                ->orderByRaw('sla_deadline_at IS NULL ASC')
                ->orderBy('sla_deadline_at')
                ->orderByDesc('created_at'),
            default => $query->orderByDesc('created_at')->orderByDesc('id'),
        };

        $perPage = max(1, min(50, (int) ($filters['per_page'] ?? 20)));

        return $query->paginate($perPage);
    }

    /**
     * Load a bare Report row by ticket code prior to policy authorization (avoids pre-auth eager loading).
     */
    public function getReportForPublicDetail(string $ticketCode): Report
    {
        return Report::query()
            ->where('ticket_code', strtoupper(trim($ticketCode)))
            ->firstOrFail();
    }

    /**
     * Eager-load detail relations and viewer-specific has_upvoted flag after authorization passes.
     */
    public function loadDetailRelations(Report $report, ?int $viewerId = null): Report
    {
        $report->load(self::DETAIL_RELATIONS);
        $report->setAttribute(
            'has_upvoted',
            $viewerId !== null && $report->upvotes()->where('user_id', $viewerId)->exists()
        );

        return $report;
    }

    /**
     * Track a public or secret report by ticket code and optional secret token.
     * Returns null when the ticket does not exist or the provided secret token is invalid.
     *
     * @return array<string, mixed>|null
     */
    public function trackReport(string $ticketCode, ?string $secretToken, ?int $viewerId = null): ?array
    {
        $normalizedCode = strtoupper(trim($ticketCode));
        $report = Report::query()
            ->where('ticket_code', $normalizedCode)
            ->first();

        if ($report === null) {
            return null;
        }

        if ($report->is_secret) {
            $token = trim((string) $secretToken);
            if ($token === '') {
                return [
                    'requires_secret_token' => true,
                    'ticket_code' => $report->ticket_code,
                ];
            }

            if (! $report->verifySecretToken($token)) {
                return null;
            }

            $report->setAttribute('authenticated_by_secret_token', true);
        }

        $this->loadDetailRelations($report, $viewerId);

        return [
            'requires_secret_token' => false,
            'ticket_code' => $report->ticket_code,
            'report' => $report,
        ];
    }

    /**
     * Compute public accountability summary ("Statistik Jujur") and OPD scorecard table (strictly read-only).
     *
     * @return array<string, mixed>
     */
    public function getPublicScorecard(?int $month, ?int $year, ?string $sort = null): array
    {
        [$startUtc, $endUtc] = $this->scorecardCalculator->resolvePeriodBounds($month, $year);

        $summaryRow = Report::query()
            ->when(
                $startUtc !== null && $endUtc !== null,
                fn (Builder $q): Builder => $q->whereBetween('created_at', [$startUtc, $endUtc])
            )
            ->selectRaw('COUNT(*) AS total_reports')
            ->selectRaw('COUNT(*) FILTER (WHERE status != ?) AS valid_tickets', [ReportStatus::REJECTED->value])
            ->selectRaw('COUNT(*) FILTER (WHERE status = ?) AS rejected_tickets', [ReportStatus::REJECTED->value])
            ->selectRaw('COUNT(*) FILTER (WHERE status = ?) AS budget_scheduled_apbd', [ReportStatus::BUDGET_SCHEDULED->value])
            ->selectRaw('COUNT(*) FILTER (WHERE status IN (?, ?)) AS verified_closed_physical', [
                ReportStatus::VERIFIED_CLOSED->value,
                ReportStatus::AUTO_VERIFIED_CLOSED->value,
            ])
            ->selectRaw('COUNT(*) FILTER (WHERE status = ?) AS closed_by_audit', [ReportStatus::CLOSED_BY_AUDIT->value])
            ->selectRaw('COUNT(*) FILTER (WHERE status IN (?, ?, ?, ?, ?, ?)) AS active_tickets', [
                ReportStatus::SUBMITTED->value,
                ReportStatus::ROUTED_TO_UNIT->value,
                ReportStatus::IN_PROGRESS->value,
                ReportStatus::PENDING_CITIZEN_SIGN_OFF->value,
                ReportStatus::DISPUTED->value,
                ReportStatus::REOPENED_BY_AUDIT->value,
            ])
            ->selectRaw('COUNT(*) FILTER (WHERE status IN (?, ?)) AS pending_verification', [
                ReportStatus::SUBMITTED->value,
                ReportStatus::ROUTED_TO_UNIT->value,
            ])
            ->selectRaw('COUNT(*) FILTER (WHERE status IN (?, ?)) AS in_progress', [
                ReportStatus::IN_PROGRESS->value,
                ReportStatus::REOPENED_BY_AUDIT->value,
            ])
            ->selectRaw('COUNT(*) FILTER (WHERE status = ?) AS pending_sign_off', [
                ReportStatus::PENDING_CITIZEN_SIGN_OFF->value,
            ])
            ->selectRaw('COUNT(*) FILTER (WHERE status = ?) AS disputed', [
                ReportStatus::DISPUTED->value,
            ])
            ->selectRaw('COUNT(*) FILTER (WHERE status NOT IN (?, ?, ?, ?) AND (is_sla_overdue = TRUE OR is_milestone_overdue = TRUE)) AS overdue_reports', [
                ReportStatus::REJECTED->value,
                ReportStatus::VERIFIED_CLOSED->value,
                ReportStatus::AUTO_VERIFIED_CLOSED->value,
                ReportStatus::CLOSED_BY_AUDIT->value,
            ])
            ->first();

        $unitCollection = $this->scorecardCalculator
            ->calculateAllUnits($month, $year)
            ->map(static function (array $unit): array {
                unset($unit['secret_count']);

                return $unit;
            });

        $scoredUnits = $unitCollection->filter(static fn (array $u): bool => $u['compliance_score'] !== null);
        $avgComplianceScore = $scoredUnits->isNotEmpty()
            ? round((float) $scoredUnits->avg('compliance_score'), 2)
            : null;

        if ($sort !== null && $sort !== '') {
            $unitCollection = match ($sort) {
                'compliance_desc' => $unitCollection->sortByDesc(static fn (array $u): float => (float) ($u['compliance_score'] ?? -1)),
                'compliance_asc' => $unitCollection->sortBy(static fn (array $u): float => (float) ($u['compliance_score'] ?? 999)),
                'overdue_desc' => $unitCollection->sortByDesc(static fn (array $u): int => (int) ($u['overdue_count'] ?? 0)),
                'dispute_desc' => $unitCollection->sortByDesc(static fn (array $u): float => (float) ($u['dispute_rate'] ?? -1)),
                'name_asc' => $unitCollection->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE),
                default => $unitCollection,
            };
        }

        $opdScorecard = $unitCollection->values()->all();

        $resolvedYear = $year ?? ($month !== null ? CarbonImmutable::now('Asia/Jakarta')->year : null);

        return [
            'period' => [
                'month' => $month,
                'year' => $resolvedYear,
                'timezone' => 'Asia/Jakarta',
            ],
            'summary' => [
                'total_reports' => (int) ($summaryRow->total_reports ?? 0),
                'valid_tickets' => (int) ($summaryRow->valid_tickets ?? 0),
                'rejected_tickets' => (int) ($summaryRow->rejected_tickets ?? 0),
                'budget_scheduled_apbd' => (int) ($summaryRow->budget_scheduled_apbd ?? 0),
                'verified_closed_physical' => (int) ($summaryRow->verified_closed_physical ?? 0),
                'closed_by_audit' => (int) ($summaryRow->closed_by_audit ?? 0),
                'active_tickets' => (int) ($summaryRow->active_tickets ?? 0),
                'overdue_reports' => (int) ($summaryRow->overdue_reports ?? 0),
                'pending_verification' => (int) ($summaryRow->pending_verification ?? 0),
                'in_progress' => (int) ($summaryRow->in_progress ?? 0),
                'pending_sign_off' => (int) ($summaryRow->pending_sign_off ?? 0),
                'disputed' => (int) ($summaryRow->disputed ?? 0),
                'avg_compliance_score' => $avgComplianceScore,
            ],
            'opd_scorecard' => $opdScorecard,
        ];
    }

    /**
     * Apply shared public query filters across map markers and paginated report browsing.
     *
     * @param  array<string, mixed>  $filters
     */
    private function applyPublicFilters(Builder $query, array $filters): void
    {
        if (isset($filters['category_id'])) {
            $query->where('category_id', (int) $filters['category_id']);
        }

        if (isset($filters['status'])) {
            $query->where('status', (string) $filters['status']);
        } elseif (! empty($filters['status_group'])) {
            $groupStatuses = ReportStatus::statusesForGroup((string) $filters['status_group']);
            if ($groupStatuses !== []) {
                $query->whereIn('status', $groupStatuses);
            }
        }

        if (filter_var($filters['has_after_photo'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $query->whereHas('photos', static fn (Builder $photoQuery): Builder => $photoQuery->where('photo_type', PhotoType::AFTER->value));
        }

        if (isset($filters['opd_unit_id'])) {
            $query->where('opd_unit_id', (int) $filters['opd_unit_id']);
        }

        if (isset($filters['district_id'])) {
            $query->where('district_id', (int) $filters['district_id']);
        }

        if (filter_var($filters['overdue_only'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $query->whereNotIn('status', [
                ReportStatus::REJECTED->value,
                ReportStatus::VERIFIED_CLOSED->value,
                ReportStatus::AUTO_VERIFIED_CLOSED->value,
                ReportStatus::CLOSED_BY_AUDIT->value,
            ])->where(function (Builder $sub): void {
                $sub->where('is_sla_overdue', true)
                    ->orWhere('is_milestone_overdue', true);
            });
        }

        $search = trim((string) ($filters['q'] ?? ''));
        if ($search !== '') {
            $escaped = addcslashes($search, '%_\\');
            $pattern = '%'.$escaped.'%';
            $query->where(function (Builder $sub) use ($pattern): void {
                $sub->where('ticket_code', 'ilike', $pattern)
                    ->orWhere('title', 'ilike', $pattern)
                    ->orWhere('description_sanitized', 'ilike', $pattern)
                    ->orWhere('address_detail', 'ilike', $pattern);
            });
        }
    }
}
