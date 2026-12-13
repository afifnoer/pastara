<?php

declare(strict_types=1);

use App\Support\CilacapBoundary;

it('accepts all 24 Kabupaten Cilacap district coordinates inside the official boundary polygon', function (): void {
    $districts = [
        ['Kedungreja', -7.5152, 108.7654],
        ['Kesugihan', -7.6264, 109.1021],
        ['Adipala', -7.6745, 109.1704],
        ['Binangun', -7.6842, 109.2661],
        ['Nusawungu', -7.6851, 109.3422],
        ['Kroya', -7.6328, 109.2471],
        ['Maos', -7.6194, 109.1468],
        ['Jeruklegi', -7.6145, 109.0195],
        ['Kawunganten', -7.5812, 108.9125],
        ['Gandrungmangu', -7.5295, 108.8594],
        ['Sidareja', -7.4842, 108.7924],
        ['Karangpucung', -7.4104, 108.8982],
        ['Cimanggu', -7.3502, 108.8415],
        ['Majenang', -7.2995, 108.7634],
        ['Wanareja', -7.3264, 108.6789],
        ['Dayeuhluhur', -7.2591, 108.6184],
        ['Sampang', -7.5681, 109.2054],
        ['Cipari', -7.4412, 108.7845],
        ['Patimuan', -7.5865, 108.7712],
        ['Bantarsari', -7.5418, 108.8902],
        ['Cilacap Selatan', -7.7376, 109.0078],
        ['Cilacap Tengah', -7.7165, 109.0154],
        ['Cilacap Utara', -7.6845, 109.0352],
        ['Kampung Laut', -7.6945, 108.8562],
    ];

    foreach ($districts as [$name, $lat, $lng]) {
        expect(CilacapBoundary::contains($lat, $lng))
            ->toBeTrue("Expected {$name} ({$lat}, {$lng}) to be inside Cilacap polygon");
    }
});

it('rejects neighboring regency coordinates inside the rectangular bounding box such as Ajibarang and Purwokerto', function (): void {
    $outsidePoints = [
        ['Ajibarang (Banyumas)', -7.4087, 109.0801],
        ['Purwokerto (Banyumas)', -7.4244, 109.2302],
        ['Wangon (Banyumas)', -7.5150, 109.0550],
        ['Lumbir (Banyumas)', -7.4450, 108.9600],
        ['Gumelar (Banyumas)', -7.3750, 109.0000],
        ['Bumiayu (Brebes)', -7.2550, 109.0050],
        ['Banjar (Jawa Barat)', -7.3700, 108.5350],
        ['Pangandaran (Jawa Barat)', -7.6850, 108.6500],
        ['Gombong (Kebumen)', -7.6060, 109.5140],
        ['Jakarta', -6.2088, 106.8456],
    ];

    foreach ($outsidePoints as [$name, $lat, $lng]) {
        expect(CilacapBoundary::contains($lat, $lng))
            ->toBeFalse("Expected {$name} ({$lat}, {$lng}) to be outside Cilacap polygon");
    }
});
