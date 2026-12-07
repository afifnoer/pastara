<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\AuditReportResource;
use App\Http\Resources\CitizenReportResource;
use App\Http\Resources\PublicReportResource;
use App\Http\Resources\UnitReportResource;
use App\Models\Report;
use App\Models\User;
use App\Services\PublicPortalService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ReportDetailController extends Controller
{
    public function __construct(
        private readonly PublicPortalService $portalService,
    ) {}

    public function show(Request $request, Report $report): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();

        match ($actor->role) {
            UserRole::WARGA => Gate::forUser($actor)->authorize('viewCitizen', $report),
            UserRole::ADMIN_UNIT => Gate::forUser($actor)->authorize('viewUnit', $report),
            UserRole::PETUGAS => Gate::forUser($actor)->authorize('viewOfficerTask', $report),
            UserRole::INSPEKTORAT, UserRole::SUPER_ADMIN => null,
        };

        $this->portalService->loadDetailRelations($report, $actor->id);

        $resource = match ($actor->role) {
            UserRole::WARGA => new CitizenReportResource($report),
            UserRole::ADMIN_UNIT, UserRole::PETUGAS => new UnitReportResource($report),
            UserRole::INSPEKTORAT => new AuditReportResource($report),
            // Hukum 4 (BR-026): Super Admin remains strictly read-only and never sees secret reporter PII.
            UserRole::SUPER_ADMIN => new PublicReportResource($report),
        };

        return ApiResponse::success($resource);
    }
}
