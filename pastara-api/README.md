# PASTARA API (`pastara-api`)

Backend REST API untuk **PASTARA Kabupaten Cilacap** yang dibangun di atas **Laravel 13**, **PHP 8.3+**, **Laravel Sanctum**, **Intervention Image**, dan **PostgreSQL**.

> Lihat dokumentasi monorepo lengkap di [`../README.md`](../README.md) serta Manual Book di [`../docs/MANUAL_BOOK_PASTARA.md`](../docs/MANUAL_BOOK_PASTARA.md).

## Fitur & Modul Backend

- **M01 Autentikasi & Profil (`AuthController`)**: Registrasi warga, login Sanctum token, ubah profil, ubah kata sandi, serta unggah & hapus foto profil berbasis database (`users.avatar_path`) dengan optimasi otomatis WebP `384x384` via Intervention Image.
- **M02 Portal Transparansi Publik (`PublicPortalController`)**: Data referensi (kategori, 24 kecamatan, 284 desa/kelurahan, unit kerja), marker peta laporan publik, daftar laporan dengan paginasi & filter, pelacakan tiket publik maupun rahasia ber-token (`POST /api/v1/public/track`), dan Rapor Kinerja Dinas & Kecamatan.
- **M03 Pelaporan Warga (`CitizenReportController`)**: Validasi koordinat dalam poligon batas Kabupaten Cilacap, pengecekan duplikat radius (200 m untuk point, 750 m untuk linear), auto-routing kategori (termasuk `CAT-05` otomatis ke 24 Pemerintah Kecamatan), mode rahasia bertoken (hash SHA-256), dukungan (`upvote`), dan pemantauan (`watch`).
- **M04 Verifikasi & Disposisi Admin Unit (`UnitReportController`)**: Penugasan petugas (Jalur 1), penjadwalan APBD & manajemen milestone (Jalur 2), mulai pengerjaan APBD, penggantian petugas (`reassign-officer`), pengalihan dinas (`reroute`), dan penolakan laporan (`reject`).
- **M05 Tugas Lapangan Petugas (`OfficerTaskController`)**: Pencatatan progres lapangan + foto progres (`PROGRESS`) serta pengunggahan 1-3 foto bukti hasil perbaikan (`EVIDENCE`) yang memicu status Escrow 72 jam.
- **M06 Escrow Konfirmasi Warga & Rating (`CitizenSignOffController`)**: Persetujuan penyelesaian (`approve`), penolakan & sanggahan foto bukti (`reject`) menuju Inspektorat, serta pemberian rating kecepatan & kualitas.
- **M07 Otomatisasi Scheduler (`routes/console.php`)**:
  - `pastara:evaluate-sla` (setiap menit)
  - `pastara:auto-verify-signoff` (setiap menit)
  - `pastara:evaluate-apbd-milestones` (harian 00:05 WIB)
  - `pastara:recalculate-scorecard` (setiap 5 menit)
- **M08 Pengawasan & Audit Inspektorat (`InspectorateController`)**: Daftar tiket sengketa/lewat SLA/APBD terlambat, resolusi sanggahan berbasis 3 foto, dan akses rapor kinerja & audit log.
- **M10 Notifikasi In-App (`NotificationController`)**: Daftar notifikasi pengguna dan tandai telah dibaca.
- **M11 Manajemen Super Admin (`Admin/*Controller`)**: CRUD pengguna (dengan password sementara & reset sandi), pengelolaan master OPD/Unit, Kategori SLA, Wilayah (Kecamatan & Desa), pemantauan semua tiket, dan log aktivitas sistem (`audit-logs`).

## Menjalankan Secara Lokal

```bash
composer install
cp .env.example .env
php artisan key:generate
# Atur DB_CONNECTION=pgsql dan kredensial database di .env
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

Menjalankan scheduler lokal:
```bash
php artisan schedule:work
```

## Pengujian & Formatting

```bash
php artisan test
./vendor/bin/pint --test
```

## Docker

```bash
docker build -t pastara-api .
```
Container menggunakan `php:8.3-fpm-alpine` bersama Nginx dan Supervisor.
