<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\UserRole;
use App\Support\CilacapBoundary;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateLocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::SUPER_ADMIN;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('code'))) {
            $this->merge(['code' => strtoupper(trim($this->input('code')))]);
        }

        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }

        if (is_string($this->input('village_type'))) {
            $this->merge(['village_type' => strtoupper(trim($this->input('village_type')))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $type = (string) $this->route('type');
        $id = (int) $this->route('id');

        if ($type === 'district') {
            $bounds = config('pastara.cilacap');

            return [
                'name' => ['sometimes', 'required', 'string', 'min:2', 'max:100'],
                'code' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('districts', 'code')->ignore($id)],
                'opd_unit_id' => [
                    'sometimes',
                    'nullable',
                    'bail',
                    'integer',
                    'min:1',
                    Rule::exists('opd_units', 'id')->where('is_active', true),
                ],
                'latitude' => ['sometimes', 'nullable', 'required_with:longitude', 'numeric', "between:{$bounds['min_lat']},{$bounds['max_lat']}"],
                'longitude' => ['sometimes', 'nullable', 'required_with:latitude', 'numeric', "between:{$bounds['min_lng']},{$bounds['max_lng']}"],
            ];
        }

        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:100'],
            'district_id' => ['sometimes', 'required', 'bail', 'integer', 'min:1', 'exists:districts,id'],
            'village_type' => ['sometimes', 'required', 'string', Rule::in(['DESA', 'KELURAHAN'])],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->route('type') !== 'district') {
                    return;
                }

                if ($validator->errors()->has('latitude') || $validator->errors()->has('longitude')) {
                    return;
                }

                $lat = $this->input('latitude');
                $lng = $this->input('longitude');
                if ($lat !== null && $lng !== null && is_numeric($lat) && is_numeric($lng) && ! CilacapBoundary::contains((float) $lat, (float) $lng)) {
                    $validator->errors()->add('latitude', CilacapBoundary::OUT_OF_BOUNDS_MESSAGE);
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
            'code.unique' => 'Kode kecamatan sudah digunakan oleh kecamatan lain.',
            'opd_unit_id.exists' => 'Unit kerja tidak ditemukan atau sedang nonaktif.',
        ];
    }
}
