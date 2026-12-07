<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ReportStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Report;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class DashboardOverviewService
{
    /**
     * Statuses counted as "done" in dashboard KPI cards & daily trend completion series.
     *
     * @var list<string>
     */
    private const DONE_STATUSES = [
        ReportStatus::VERIFIED_CLOSED->value,
        ReportStatus::AUTO_VERIFIED_CLOSED->value,
        ReportStatus::CLOSED_BY_AUDIT->value,
    ];

    /**
     * Build role-scoped dashboard KPI, daily trend, category distribution, and mini-map points.
     *
     * @return array<string, mixed>
     */
    public function getOverview(User $user, int $days = 10): array
    {
        $days = max(7, min(30, $days));

        // 1. Counts grouped by ReportStatus
        $statusRows = $this->scopedBaseQuery($user)
            ->select('status', DB::raw('COUNT(*) AS total'))
            ->groupBy('status')
            ->get();

        $countsByStatus = [];
        foreach (ReportStatus::cases() as $statusCase) {
            $countsByStatus[$statusCase->value] = 0;
        }

        $totalReports = 0;
        foreach ($statusRows as $row) {
            $statusKey = $row->status instanceof ReportStatus ? $row->status->value : (string) $row->status;
            $count = (int) $row->total;
            $countsByStatus[$statusKey] = $count;
            $totalReports += $count;
        }

        $kpiGroups = [
            'not_started' => $countsByStatus[ReportStatus::SUBMITTED->value]
                + $countsByStatus[ReportStatus::ROUTED_TO_UNIT->value],
            'in_progress' => $countsByStatus[ReportStatus::IN_PROGRESS->value]
                + $countsByStatus[ReportStatus::REOPENED_BY_AUDIT->value],
            'waiting_confirm_or_disputed' => $countsByStatus[ReportStatus::PENDING_CITIZEN_SIGN_OFF->value]
                + $countsByStatus[ReportStatus::DISPUTED->value],
            'budget_scheduled' => $countsByStatus[ReportStatus::BUDGET_SCHEDULED->value],
            'done' => $countsByStatus[ReportStatus::VERIFIED_CLOSED->value]
                + $countsByStatus[ReportStatus::AUTO_VERIFIED_CLOSED->value]
                + $countsByStatus[ReportStatus::CLOSED_BY_AUDIT->value],
            'rejected' => $countsByStatus[ReportStatus::REJECTED->value],
        ];

        // 2. Daily trend for the last N days in Asia/Jakarta timezone
        $todayWib = CarbonImmutable::now('Asia/Jakarta')->startOfDay();
        $startWib = $todayWib->subDays($days - 1);
        $startUtc = $startWib->utc();

        $trendBuckets = [];
        for ($i = 0; $i < $days; $i++) {
            $dateStr = $startWib->addDays($i)->toDateString();
            $trendBuckets[$dateStr] = [
                'date' => $dateStr,
                'incoming' => 0,
                'completed' => 0,
            ];
        }

        $recentRows = $this->scopedBaseQuery($user)
            ->where('created_at', '>=', $startUtc)
            ->get(['status', 'created_at']);

        foreach ($recentRows as $row) {
            if ($row->created_at === null) {
                continue;
            }

            $dateStr = $row->created_at->setTimezone('Asia/Jakarta')->toDateString();
            if (! isset($trendBuckets[$dateStr])) {
                continue;
            }

            $trendBuckets[$dateStr]['incoming']++;
            $statusVal = $row->status instanceof ReportStatus ? $row->status->value : (string) $row->status;
            if (in_array($statusVal, self::DONE_STATUSES, true)) {
                $trendBuckets[$dateStr]['completed']++;
            }
        }

        // 3. Distribution by category
        $categoryCountRows = $this->scopedBaseQuery($user)
            ->select('category_id', DB::raw('COUNT(*) AS total'))
            ->groupBy('category_id')
            ->get()
            ->keyBy('category_id');

        $categories = Category::query()
            ->whereIn('id', $categoryCountRows->keys()->all())
            ->get(['id', 'code', 'name', 'short_name'])
            ->keyBy('id');

        $byCategory = $categoryCountRows
            ->map(static function (object $row) use ($categories): array {
                $cat = $categories->get($row->category_id);

                return [
                    'category_id' => (int) $row->category_id,
                    'code' => $cat?->code ?? '',
                    'name' => $cat?->name ?? 'Kategori',
                    'short_name' => $cat?->short_name ?? $cat?->name ?? 'Kategori',
                    'count' => (int) $row->total,
                ];
            })
            ->sort(static function (array $a, array $b): int {
                if ($a['count'] !== $b['count']) {
                    return $b['count'] <=> $a['count'];
                }

                return strcmp($a['code'], $b['code']);
            })
            ->values()
            ->all();

        // 4. Lightweight mini-map points (up to 500 most recent scoped reports, zero PII)
        $mapPoints = $this->scopedBaseQuery($user)
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->limit(500)
            ->get(['id', 'ticket_code', 'title', 'status', 'latitude', 'longitude'])
            ->map(static fn (Report $report): array => [
                'id' => $report->id,
                'ticket_code' => $report->ticket_code,
                'title' => $report->title,
                'status' => $report->status->value,
                'status_label' => $report->status->label(),
                'latitude' => (float) $report->latitude,
                'longitude' => (float) $report->longitude,
            ])
            ->values()
            ->all();

        return [
            'scope' => $user->role->value,
            'total_reports' => $totalReports,
            'kpi_groups' => $kpiGroups,
            'counts_by_status' => $countsByStatus,
            'daily_trend' => array_values($trendBuckets),
            'by_category' => $byCategory,
            'map_points' => $mapPoints,
        ];
    }

    /**
     * Build the strictly role-isolated base report query for the authenticated user.
     *
     * @return Builder<Report>
     */
    private function scopedBaseQuery(User $user): Builder
    {
        $query = Report::query();

        return match ($user->role) {
            UserRole::WARGA => $query->where(static function (Builder $sub) use ($user): void {
                $sub->where('reporter_id', $user->id)
                    ->orWhere(static function (Builder $watched) use ($user): void {
                        $watched->where('is_secret', false)
                            ->whereHas(
                                'upvotes',
                                static fn (Builder $u): Builder => $u
                                    ->where('user_id', $user->id)
                                    ->where('is_watching', true)
                            );
                    });
            }),
            UserRole::ADMIN_UNIT => $query->where('opd_unit_id', (int) $user->opd_unit_id),
            UserRole::PETUGAS => $query->where('assigned_officer_id', $user->id),
            UserRole::INSPEKTORAT, UserRole::SUPER_ADMIN => $query,
        };
    }
}
