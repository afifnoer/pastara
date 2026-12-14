<?php

declare(strict_types=1);

namespace App\Enums;

enum UnitLevel: string
{
    case OPD = 'OPD';
    case KECAMATAN = 'KECAMATAN';
    case INSPEKTORAT = 'INSPEKTORAT';

    public function label(): string
    {
        return match ($this) {
            self::OPD => 'OPD Kabupaten',
            self::KECAMATAN => 'Pemerintah Kecamatan',
            self::INSPEKTORAT => 'Inspektorat Daerah',
        };
    }
}
