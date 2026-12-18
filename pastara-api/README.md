# PASTARA API (`pastara-api`)

Backend REST API untuk aplikasi PASTARA berbasis Laravel 13, PHP 8.3+, PostgreSQL 15+, Laravel Sanctum, dan Intervention Image v4.

Ringkasan proyek dan panduan pengguna tersedia di [../README.md](../README.md) dan [../docs/MANUAL_BOOK.md](../docs/MANUAL_BOOK.md).

## Arsitektur Singkat

- **Autentikasi:** Laravel Sanctum (`Bearer Token`, masa berlaku default 24 jam via `SANCTUM_TOKEN_EXPIRATION_MINUTES=1440`) dengan pencocokan email *case-sensitive*.
- **State Machine & Escrow Guard:** 13 transisi status laporan dikelola di `App\Services\ReportStateMachineService` dengan `DB::transaction()` dan `lockForUpdate()`. Penutupan tiket sepihak oleh Admin Unit, Petugas, atau Super Admin ditolak dengan `HTTP 403 ESCROW_LOCK_VIOLATION`.
- **Geospasial & Media:** Validasi poligon batas Kabupaten Cilacap (`App\Support\CilacapBoundary`), deteksi duplikat Haversine (`750 m` linear / `200 m` titik), routing otomatis kategori `CAT-05` ke 24 unit kecamatan, validasi jarak dan usia EXIF foto bukti (`<= 24 jam`), konversi gambar ke WebP tanpa EXIF, serta sensor otomatis NIK dan nomor HP pada deskripsi.
- **Audit Log & Rapor OPD:** Tabel `audit_logs` bersifat *insert-only* (dilindungi model dan trigger PostgreSQL). Rapor OPD dihitung dari bobot 50% kepatuhan SLA, 30% penyelesaian fisik, dan 20% anti-sengketa.

## Prasyarat & Instalasi Lokal

Prasyarat: PHP `>= 8.3` (`pdo_pgsql`, `pgsql`, `gd` WebP, `exif`, `intl`, `mbstring`, `bcmath`, `zip`), Composer 2.x, dan PostgreSQL `>= 15`.

```bash
cd pastara-api
composer install
cp .env.example .env
php artisan key:generate
```

Buat database PostgreSQL (misalnya `pastara_db`), atur koneksi `DB_*`, `APP_URL`, dan `FRONTEND_URL` di `.env`, lalu jalankan:

```bash
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve
```

## Dokumentasi API

Backend menyediakan 57 operasi REST di bawah prefix `/api/v1` (dengan rate limiter untuk `login`, `track`, `create-report`, dan `api`):

- Base URL: `http://localhost:8000/api/v1`
- Health Check: `GET http://localhost:8000/api/v1/health`
- Dokumentasi interaktif (Scalar): `GET http://localhost:8000/docs` (aktif jika `API_DOCS_ENABLED=true`)
- Spesifikasi OpenAPI 3.0.3: `GET http://localhost:8000/docs/openapi.yaml`

## Scheduler (`routes/console.php`)

| Command | Jadwal | Fungsi |
|---|---|---|
| `pastara:evaluate-sla` | Setiap menit | Memantau batas Zona Kuning (`>= 70%`) dan Zona Merah (`>= 100%`) SLA |
| `pastara:auto-verify-signoff` | Setiap menit | Mengirim pengingat sisa 24 jam dan menutup tiket otomatis setelah 72 jam |
| `pastara:evaluate-apbd-milestones` | Harian `00:05 Asia/Jakarta` | Mengecek tenggat dokumen RKA (7 hari kerja) dan keterlambatan milestone |
| `pastara:recalculate-scorecard` | Setiap 5 menit | Menghitung ulang skor Rapor OPD |

## Data Seeder (`CilacapSimulationSeeder`)

`php artisan db:seed` bersifat idempoten dan membuat 29 unit kerja (4 OPD, 1 Inspektorat, 24 Kecamatan), 7 kategori (`CAT-01` sampai `CAT-07`), 24 kecamatan, 50 desa/kelurahan, 78 akun pengguna (kata sandi **`Pastara2027!`**), dan 55 laporan (5 tiket contoh + 50 tiket simulasi) beserta aset foto WebP dan PDF RKA.

### 11 Akun Uji Inti (Kata Sandi: `Pastara2027!`)

| Email | Peran | Unit |
|---|---|---|
| `warga.demo@pastara.id` | `WARGA` | - |
| `admin.dpupr@pastara.id` | `ADMIN_UNIT` | `DPUPR` |
| `admin.dishub@pastara.id` | `ADMIN_UNIT` | `DISHUB` |
| `admin.dlh@pastara.id` | `ADMIN_UNIT` | `DLH` |
| `admin.disdikbud@pastara.id` | `ADMIN_UNIT` | `DISDIKBUD` |
| `admin.kec.majenang@pastara.id` | `ADMIN_UNIT` | `KEC_MAJENANG` |
| `petugas.dpupr@pastara.id` | `PETUGAS` | `DPUPR` |
| `petugas.dishub@pastara.id` | `PETUGAS` | `DISHUB` |
| `petugas.dlh@pastara.id` | `PETUGAS` | `DLH` |
| `auditor.inspektorat@pastara.id` | `INSPEKTORAT` | `INSPEKTORAT` |
| `superadmin@pastara.id` | `SUPER_ADMIN` | - |

## Pengujian

```bash
php artisan test
```

Menjalankan 38 berkas tes otomatis (Pest/PHPUnit) untuk seluruh modul API, Escrow Guard, *concurrency locking*, validasi poligon dan geotag, sensor PII, scheduler, serta sinkronisasi OpenAPI.

## Docker

`Dockerfile` menggunakan `php:8.3-fpm-alpine` dengan Nginx dan Supervisor (`docker/*`) serta healthcheck `GET /api/v1/health`.

1. Atur variabel container: `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY`, `APP_URL`, `FRONTEND_URL` (juga dipakai untuk CORS `/storage/*`), `DB_*`, `RUN_MIGRATIONS=true` (opsional), `SYNC_SEED_MEDIA=true`, dan `API_DOCS_ENABLED`.
2. Mount persistent volume di `/var/www/html/storage/app/public`.
3. Jalankan seeder awal sekali: `php artisan db:seed --class=CilacapSimulationSeeder --force`.
4. Jalankan cron scheduler setiap menit: `* * * * * php /var/www/html/artisan schedule:run >> /dev/null 2>&1`.
