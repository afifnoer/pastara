<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\PhotoType;
use App\Models\Report;
use App\Services\SlaEngineService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * @mixin Report
 */
class PublicReportCardResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var SlaEngineService $slaEngine */
        $slaEngine = app(SlaEngineService::class);
        $report = $this->resource;

        $category = $report->relationLoaded('category') ? $report->category : null;
        $opdUnit = $report->relationLoaded('opdUnit') ? $report->opdUnit : null;
        $district = $report->relationLoaded('district') ? $report->district : null;
        $village = $report->relationLoaded('village') ? $report->village : null;

        $thumbnailUrl = null;
        $beforePhotoUrl = null;
        $afterPhotoUrl = null;
        $afterThumbnailUrl = null;

        if ($report->relationLoaded('photos')) {
            $firstBefore = $report->photos
                ->where('photo_type', PhotoType::BEFORE)
                ->sortBy(['cycle', 'sequence'])
                ->first();

            if ($firstBefore !== null) {
                $thumbnailUrl = Storage::disk('public')->url($firstBefore->thumbnail_path);
                $beforePhotoUrl = $firstBefore->file_path !== null
                    ? Storage::disk('public')->url($firstBefore->file_path)
                    : $thumbnailUrl;
            }

            $latestAfter = $report->photos
                ->where('photo_type', PhotoType::AFTER)
                ->sortBy([
                    ['cycle', 'desc'],
                    ['sequence', 'asc'],
                ])
                ->first();

            if ($latestAfter !== null) {
                $afterThumbnailUrl = Storage::disk('public')->url($latestAfter->thumbnail_path);
                $afterPhotoUrl = $latestAfter->file_path !== null
                    ? Storage::disk('public')->url($latestAfter->file_path)
                    : $afterThumbnailUrl;
            }
        }

        $viewer = $request->user('sanctum') ?? $request->user();
        $hasUpvoted = (bool) ($report->getAttribute('has_upvoted') ?? false);
        $isOwnReport = $viewer !== null && (int) $viewer->id === (int) $report->reporter_id;

        return [
            'id' => $report->id,
            'ticket_code' => $report->ticket_code,
            'title' => $report->title,
            'status' => $report->status->value,
            'status_label' => $report->status->label(),
            'status_badge_color' => $report->status->badgeColor(),
            'resolution_track' => $report->resolution_track?->value,
            'current_cycle' => $report->current_cycle,
            'is_secret' => $report->is_secret,
            'upvote_count' => $report->upvote_count,
            'has_upvoted' => $hasUpvoted,
            'is_own_report' => $isOwnReport,
            'thumbnail_url' => $thumbnailUrl,
            'before_photo_url' => $beforePhotoUrl,
            'after_photo_url' => $afterPhotoUrl,
            'after_thumbnail_url' => $afterThumbnailUrl,
            'has_before_after_photos' => $beforePhotoUrl !== null && $afterPhotoUrl !== null,
            'category' => $category !== null ? [
                'id' => $category->id,
                'code' => $category->code,
                'name' => $category->name,
                'short_name' => $category->short_name ?? $category->name,
                'issue_type' => $category->issue_type->value,
            ] : null,
            'opd_unit' => $opdUnit !== null ? [
                'id' => $opdUnit->id,
                'code' => $opdUnit->code,
                'name' => $opdUnit->name,
                'level' => $opdUnit->level->value,
            ] : null,
            'location' => [
                'latitude' => (float) $report->latitude,
                'longitude' => (float) $report->longitude,
                'district' => $district !== null ? [
                    'id' => $district->id,
                    'name' => $district->name,
                ] : null,
                'village' => $village !== null ? [
                    'id' => $village->id,
                    'name' => $village->name,
                    'type' => $village->type,
                ] : null,
                'address_detail' => $report->address_detail,
            ],
            'sla' => [
                'sla_deadline_at' => $report->sla_deadline_at?->toIso8601ZuluString(),
                'sla_zone' => $slaEngine->calculateZone($report)->value,
                'sla_remaining_seconds' => $slaEngine->remainingSeconds($report),
                'is_sla_overdue' => $report->is_sla_overdue,
                'is_milestone_overdue' => $report->is_milestone_overdue,
                'is_late' => $report->is_late,
            ],
            'created_at' => $report->created_at?->toIso8601ZuluString(),
        ];
    }
}
