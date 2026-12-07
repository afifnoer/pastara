<?php

declare(strict_types=1);

namespace App\Http\Requests\Public;

use App\Enums\ReportStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MapMarkersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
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
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'status' => ['nullable', 'string', Rule::enum(ReportStatus::class)],
            'status_group' => ['nullable', 'string', Rule::in(ReportStatus::groupNames())],
            'opd_unit_id' => ['nullable', 'integer', 'exists:opd_units,id'],
            'district_id' => ['nullable', 'integer', 'exists:districts,id'],
            'overdue_only' => ['nullable', 'boolean'],
            'bbox' => ['nullable', 'string', 'regex:/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/'],
        ];
    }
}
