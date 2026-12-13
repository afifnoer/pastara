<?php

declare(strict_types=1);

namespace App\Http\Requests\Citizen;

use App\Support\CilacapBoundary;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class NearbyReportRequest extends FormRequest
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
        $bounds = config('pastara.cilacap');

        return [
            'category_id' => ['bail', 'required', 'integer', 'min:1', 'exists:categories,id'],
            'latitude' => ['required', 'numeric', "between:{$bounds['min_lat']},{$bounds['max_lat']}"],
            'longitude' => ['required', 'numeric', "between:{$bounds['min_lng']},{$bounds['max_lng']}"],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->has('latitude') || $validator->errors()->has('longitude')) {
                    return;
                }

                $lat = $this->input('latitude');
                $lng = $this->input('longitude');
                if (is_numeric($lat) && is_numeric($lng) && ! CilacapBoundary::contains((float) $lat, (float) $lng)) {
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
            'latitude.between' => CilacapBoundary::OUT_OF_BOUNDS_MESSAGE,
            'longitude.between' => CilacapBoundary::OUT_OF_BOUNDS_MESSAGE,
            'category_id.exists' => 'Kategori laporan tidak ditemukan.',
        ];
    }
}
