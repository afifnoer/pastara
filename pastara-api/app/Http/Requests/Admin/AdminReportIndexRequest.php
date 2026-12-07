<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\ReportStatus;
use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AdminReportIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::SUPER_ADMIN;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('overdue_only')) {
            $raw = $this->input('overdue_only');
            if (is_string($raw)) {
                $parsed = filter_var($raw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if ($parsed !== null) {
                    $this->merge(['overdue_only' => $parsed]);
                }
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', Rule::enum(ReportStatus::class)],
            'status_group' => ['nullable', 'string', Rule::in(ReportStatus::groupNames())],
            'category_id' => ['bail', 'nullable', 'integer', 'min:1', 'exists:categories,id'],
            'opd_unit_id' => ['bail', 'nullable', 'integer', 'min:1', 'exists:opd_units,id'],
            'district_id' => ['bail', 'nullable', 'integer', 'min:1', 'exists:districts,id'],
            'overdue_only' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'string', 'in:latest,oldest,sla'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'between:5,50'],
        ];
    }
}
