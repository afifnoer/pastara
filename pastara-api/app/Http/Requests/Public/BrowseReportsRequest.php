<?php

declare(strict_types=1);

namespace App\Http\Requests\Public;

use App\Enums\ReportStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BrowseReportsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['overdue_only', 'has_after_photo'] as $boolField) {
            if ($this->has($boolField)) {
                $raw = $this->input($boolField);
                if (is_string($raw)) {
                    $parsed = filter_var($raw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($parsed !== null) {
                        $this->merge([$boolField => $parsed]);
                    }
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
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'status' => ['nullable', 'string', Rule::enum(ReportStatus::class)],
            'status_group' => ['nullable', 'string', Rule::in(ReportStatus::groupNames())],
            'opd_unit_id' => ['nullable', 'integer', 'exists:opd_units,id'],
            'district_id' => ['nullable', 'integer', 'exists:districts,id'],
            'overdue_only' => ['nullable', 'boolean'],
            'has_after_photo' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'string', 'in:latest,upvotes,sla'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ];
    }
}
