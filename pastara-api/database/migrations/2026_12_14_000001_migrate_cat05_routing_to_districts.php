<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('districts', 'opd_unit_id')) {
            Schema::table('districts', function (Blueprint $table): void {
                $table->foreignId('opd_unit_id')
                    ->nullable()
                    ->after('code')
                    ->constrained('opd_units')
                    ->nullOnDelete();
                $table->index('opd_unit_id', 'idx_districts_opd_unit');
            });
        }

        if (Schema::hasColumn('villages', 'opd_unit_id')) {
            Schema::table('villages', function (Blueprint $table): void {
                $table->dropConstrainedForeignId('opd_unit_id');
            });
        }

        if (Schema::hasColumn('categories', 'route_by_village') && ! Schema::hasColumn('categories', 'route_by_district')) {
            Schema::table('categories', function (Blueprint $table): void {
                $table->renameColumn('route_by_village', 'route_by_district');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('categories', 'route_by_district') && ! Schema::hasColumn('categories', 'route_by_village')) {
            Schema::table('categories', function (Blueprint $table): void {
                $table->renameColumn('route_by_district', 'route_by_village');
            });
        }

        if (! Schema::hasColumn('villages', 'opd_unit_id')) {
            Schema::table('villages', function (Blueprint $table): void {
                $table->foreignId('opd_unit_id')
                    ->nullable()
                    ->after('district_id')
                    ->constrained('opd_units')
                    ->nullOnDelete();
            });
        }

        if (Schema::hasColumn('districts', 'opd_unit_id')) {
            Schema::table('districts', function (Blueprint $table): void {
                $table->dropIndex('idx_districts_opd_unit');
                $table->dropConstrainedForeignId('opd_unit_id');
            });
        }
    }
};
