<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\IssueType;
use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::SUPER_ADMIN;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('code'))) {
            $normalized = strtoupper(trim($this->input('code')));
            $this->merge(['code' => $normalized !== '' ? $normalized : null]);
        }

        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }

        if (is_string($this->input('short_name'))) {
            $trimmed = trim($this->input('short_name'));
            $this->merge(['short_name' => $trimmed !== '' ? $trimmed : null]);
        }

        if (is_string($this->input('description'))) {
            $this->merge(['description' => trim($this->input('description'))]);
        }

        if (is_string($this->input('issue_type'))) {
            $this->merge(['issue_type' => strtoupper(trim($this->input('issue_type')))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'code' => [
                'nullable',
                'string',
                'min:2',
                'max:20',
                'regex:/^[A-Z0-9_-]+$/',
                'unique:categories,code',
            ],
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'short_name' => ['nullable', 'string', 'min:2', 'max:60'],
            'description' => ['nullable', 'string', 'max:1000'],
            'default_opd_unit_id' => [
                'nullable',
                'bail',
                'integer',
                'min:1',
                Rule::exists('opd_units', 'id')->where('is_active', true),
            ],
            'route_by_village' => ['sometimes', 'boolean'],
            'default_sla_hours' => ['required', 'integer', Rule::in([24, 48, 72])],
            'issue_type' => ['required', 'string', Rule::enum(IssueType::class)],
            'duplicate_radius_m' => ['required', 'integer', 'min:50', 'max:999'],
            'geotag_tolerance_m' => ['required', 'integer', 'min:25', 'max:1000'],
            'recommend_secret' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $routeByVillage = filter_var($this->input('route_by_village', false), FILTER_VALIDATE_BOOLEAN);

                if (! $routeByVillage && $this->input('default_opd_unit_id') === null) {
                    $validator->errors()->add(
                        'default_opd_unit_id',
                        'Unit kerja tujuan default wajib dipilih untuk kategori yang tidak dirutekan berdasarkan desa/kelurahan.'
                    );
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'code.unique' => 'Kode kategori sudah terdaftar.',
            'code.regex' => 'Kode kategori hanya boleh berisi huruf kapital, angka, tanda hubung (-), atau garis bawah (_).',
            'default_opd_unit_id.exists' => 'Unit kerja tujuan default tidak ditemukan atau sedang nonaktif.',
            'default_sla_hours.in' => 'Durasi SLA default harus 24, 48, atau 72 jam.',
            'duplicate_radius_m.min' => 'Radius deteksi duplikat minimal 50 meter.',
            'duplicate_radius_m.max' => 'Radius deteksi duplikat maksimal 999 meter.',
            'geotag_tolerance_m.min' => 'Toleransi geotag minimal 25 meter.',
            'geotag_tolerance_m.max' => 'Toleransi geotag maksimal 1000 meter.',
        ];
    }
}
