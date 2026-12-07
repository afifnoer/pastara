<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\DashboardOverviewService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(
        private readonly DashboardOverviewService $dashboardService,
    ) {}

    public function overview(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'days' => ['nullable', 'integer', 'between:7,30'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $days = isset($validated['days']) ? (int) $validated['days'] : 10;

        return ApiResponse::success(
            $this->dashboardService->getOverview($actor, $days)
        );
    }
}
