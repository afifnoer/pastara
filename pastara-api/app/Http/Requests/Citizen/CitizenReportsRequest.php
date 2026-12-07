<?php

declare(strict_types=1);

namespace App\Http\Requests\Citizen;

use App\Enums\ReportStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CitizenReportsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'tab' => ['nullable', 'string', 'in:mine,watching'],
            'status' => ['nullable', 'string', Rule::enum(ReportStatus::class)],
            'status_group' => ['nullable', 'string', Rule::in(ReportStatus::groupNames())],
            'q' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'string', 'in:latest,oldest'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'between:5,50'],
        ];
    }
}
