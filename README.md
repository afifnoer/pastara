# PASTARA Kabupaten Cilacap

**Platform Aspirasi & Transparansi Infrastruktur Warga**

[![Laravel 13](https://img.shields.io/badge/Backend-Laravel%2013%20%7C%20PHP%208.3-FF2D20?style=flat-square&logo=laravel&logoColor=white)](./pastara-api)
[![React 19](https://img.shields.io/badge/Frontend-React%2019%20%7C%20Vite%206%20%7C%20TS%205.8-077A57?style=flat-square&logo=react&logoColor=white)](./pastara-web)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-336791?style=flat-square&logo=postgresql&logoColor=white)](#prasyarat-sistem)
[![Tailwind CSS v4](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](./pastara-web)

PASTARA adalah sistem pelaporan infrastruktur dan layanan publik berbasis web untuk Pemerintah Kabupaten Cilacap yang menjamin setiap laporan warga **tidak pernah ditutup sepihak**. Penyelesaian tiket dikunci oleh mekanisme **Escrow Konfirmasi Warga (72 Jam)** dengan bukti foto sebelum-sesudah, pemisahan jujur antara penanganan rutin dan proyek beranggaran **APBD**, pelaporan rahasia bertoken untuk pengaduan sensitif, serta **Rapor Kinerja Dinas & Kecamatan** yang dihitung otomatis secara transparan.

> **Dokumentasi Pengguna & Lomba:**
> - Manual Book (Markdown): [`docs/MANUAL_BOOK_PASTARA.md`](./docs/MANUAL_BOOK_PASTARA.md)
> - Manual Book Siap Cetak (PDF): [`docs/Manual_Book_PASTARA_Cilacap.pdf`](./docs/Manual_Book_PASTARA_Cilacap.pdf)

---

## Pratinjau Aplikasi

| Beranda & Before-After Escrow | Peta Laporan Publik Cilacap |
| :---: | :---: |
| ![Beranda PASTARA](./docs/images/01-beranda-hero.png) | ![Peta Laporan Cilacap](./docs/images/03-peta-laporan.png) |

| Rapor Kinerja Dinas & Kecamatan | Penanganan Tugas Lapangan (2 Tab) |
| :---: | :---: |
| ![Rapor Kinerja Dinas](./docs/images/04-rapor-dinas.png) | ![Modal Penanganan Petugas](./docs/images/12-dashboard-petugas.png) |

---

## Empat Pilar Utama PASTARA

1. **Escrow Konfirmasi Warga (72 Jam)**
   Petugas lapangan yang telah menyelesaikan perbaikan wajib mengunggah 1-3 foto bukti hasil beserta keterangan minimal 20 karakter. Status tiket berubah menjadi `PENDING_CITIZEN_SIGN_OFF` (Konfirmasi Warga) dengan hitungan mundur 72 jam. Warga dapat **menyetujui penyelesaian + memberi rating** atau **menolak & mengajukan sanggahan dengan foto bukti** agar langsung diperiksa oleh **Inspektorat Daerah**. Super Admin maupun Admin Unit tidak memiliki hak menutup tiket secara sepihak.
2. **Pemisahan Jalur 1 (Operasional) vs Jalur 2 (Terjadwal APBD)**
   Perbaikan kecil/rutin langsung ditugaskan ke petugas lapangan dengan target SLA (24/48/72 jam). Kerusakan besar yang membutuhkan pengadaan/anggaran tahunan masuk ke status `SCHEDULED_APBD` lengkap dengan dokumen penganggaran, target jadwal, serta tahapan (milestone) yang dipantau terpisah sehingga tidak memanipulasi angka "Selesai" pada rapor kinerja.
3. **Mode Rahasia Ber-Token untuk Laporan Sensitif**
   Kategori sensitif seperti *Sekolah & Pendidikan* (`CAT-06`) dan *Pungli / Maladministrasi Layanan* (`CAT-07`) merekomendasikan Mode Rahasia. Laporan rahasia disembunyikan dari peta publik, tidak menampilkan identitas pelapor, dan hanya dapat dilacak atau dikonfirmasi menggunakan kombinasi **Kode Tiket (`PST-...`) + Kode Rahasia (`TKN-...`)** yang di-hash di database.
4. **Rapor Kinerja Transparan & Otomatisasi Scheduler**
   Setiap dinas (OPD), Inspektorat, dan 24 Pemerintah Kecamatan dinilai otomatis melalui rumus skor komposit: **Ketepatan Waktu SLA (50%)**, **Tingkat Selesai Fisik (30%)**, dan **Tanpa Sanggahan/Penolakan Ulang (20%)**, yang dihitung berkala oleh 4 perintah scheduler Laravel.

---

## Arsitektur & Teknologi

Monorepo ini terbagi menjadi dua layanan utama (`pastara-api` dan `pastara-web`) beserta dokumentasi di folder `docs/`:

```text
pastara-repo/
├── pastara-api/              # REST API Backend (Laravel 13, PHP 8.3+, Sanctum, PostgreSQL)
│   ├── app/                  # Controllers (Api/V1), Services, Models, Policies, Console Commands
│   ├── database/             # Migrations & CilacapSimulationSeeder (24 Kecamatan, 284 Desa)
│   ├── routes/               # api.php (/api/v1/*) & console.php (4 scheduler commands)
│   ├── tests/                # Pest 4 automated feature & security test suite
│   └── Dockerfile            # PHP 8.3-FPM + Nginx + Supervisor container
├── pastara-web/              # Single Page Application (React 19, Vite 6, TypeScript 5.8)
│   ├── src/pages/            # 14 halaman (Publik, Auth, Profil, dan 5 Workspace Role)
│   ├── src/components/       # AppShell, WorkspaceShell, Peta Leaflet, Grafik Recharts, Modal
│   ├── src/services/         # livePastaraService (API Laravel) & mockPastaraService (offline)
│   ├── src/config/           # Kategori, poligon batas Cilacap, warna status & konfigurasi peta
│   └── Dockerfile            # Multi-stage Node 22 builder + Nginx 1.27 Alpine
├── docs/                     # Manual Book Markdown, PDF siap cetak, dan tangkapan layar
└── README.md                 # Dokumentasi utama repositori
```

### Stack Teknologi Utama

| Lapisan | Teknologi & Versi (Branch `develop`) |
| --- | --- |
| **Backend API** | PHP `^8.3`, Laravel `^13.0`, Laravel Sanctum `^4.0`, Intervention Image `^4.4` (konversi foto & avatar ke WebP) |
| **Database** | PostgreSQL (skema relasional lengkap: laporan, foto, dukungan, jadwal APBD, milestone, sengketa, rating, notifikasi, audit log) |
| **Frontend SPA** | React `19.1`, TypeScript `5.8`, Vite `6.2`, Tailwind CSS `v4.1`, React Router `v7` |
| **Peta & Grafik** | Leaflet `1.9.4`, `leaflet.markercluster` `1.5.3` (OpenStreetMap + batas poligon Cilacap), Recharts `3.11` |
| **State & Form** | TanStack React Query `5.74`, React Hook Form `7.55`, Zod `3.24`, Framer Motion `12.7`, Lucide React |
| **Pengujian** | Pest `^4.7` & Laravel Pint `^1.27` (Backend), Vitest `3.1` & ESLint `9` (Frontend) |

---

## Peran Pengguna (RBAC)

| Peran | Rute Utama | Ringkasan Hak Akses |
| --- | --- | --- |
| **Publik / Tamu** | `/`, `/peta`, `/rapor-opd`, `/lacak`, `/tiket/:code` | Melihat beranda & peta laporan selesai, menjelajah peta laporan berjalan, melihat rapor dinas & kecamatan, melacak tiket publik maupun rahasia (dengan token). |
| **Warga Pelapor** | `/warga`, `/lapor`, `/profil` | Membuat laporan baru (termasuk GPS otomatis, batas poligon Cilacap, deteksi duplikat radius, mode rahasia), mendukung/memantau laporan, menyetujui atau menyanggah bukti perbaikan (Escrow 72 jam), memberi rating, dan mengelola profil + foto profil. |
| **Admin Unit (OPD & 24 Kecamatan)** | `/admin-unit`, `/profil` | Memverifikasi laporan masuk sesuai unitnya, mendisposisi ke **Petugas Lapangan** (Jalur 1), menjadwalkan ke **APBD + Milestone** (Jalur 2), mengganti petugas, mengalihkan dinas (reroute), atau menolak laporan tidak valid. |
| **Petugas Lapangan** | `/petugas`, `/profil` | Melihat daftar tugas aktif & tugas dikerjakan ulang, membuka navigasi Google Maps, mencatat progres lapangan beserta foto progres (Tab 1), serta mengunggah 1-3 foto bukti hasil perbaikan + keterangan minimal 20 karakter untuk konfirmasi warga (Tab 2). |
| **Inspektorat Daerah** | `/inspektorat`, `/profil` | Memeriksa antrean sengketa (*Perlu Diperiksa*) melalui perbandingan 3 foto (laporan warga, bukti petugas, sanggahan warga), memantau tiket lewat batas waktu SLA & keterlambatan APBD, menerbitkan putusan audit, serta meninjau rapor dinas & log audit. |
| **Super Admin** | `/super-admin`, `/profil` | Mengelola akun pengguna (tambah akun & reset sandi via modal kredensial sekali tampil), mengelola master Dinas/Unit, Kategori SLA, Wilayah (24 Kecamatan & Desa/Kelurahan), dan memantau seluruh tiket serta Aktivitas Sistem. **Tidak dapat menutup/mengubah status laporan warga (Escrow Guard).** |

---

## 7 Kategori Laporan & Routing Otomatis

Setiap laporan yang dikirim warga otomatis diarahkan ke unit kerja berwenang berdasarkan kategori dan lokasi kecamatan:

| Kode | Kategori Laporan | Unit Tujuan Otomatis | Target SLA | Geometri & Radius Duplikat | Mode Rahasia |
| --- | --- | --- | --- | --- | --- |
| `CAT-01` | Jalan & Jembatan Rusak | Dinas Pekerjaan Umum dan Penataan Ruang (DPUPR) | 72 Jam | Linear / 750 m (Geotag 500 m) | Opsional |
| `CAT-02` | Lampu Jalan, Rambu & Lalu Lintas | Dinas Perhubungan (Dishub) | 24 Jam | Point / 200 m (Geotag 100 m) | Opsional |
| `CAT-03` | Sampah & Pohon | Dinas Lingkungan Hidup (DLH) | 48 Jam | Point / 200 m (Geotag 100 m) | Opsional |
| `CAT-04` | Saluran/Drainase & Banjir Lingkungan | Dinas Pekerjaan Umum dan Penataan Ruang (DPUPR) | 72 Jam | Linear / 750 m (Geotag 500 m) | Opsional |
| `CAT-05` | Fasilitas Lingkungan RT/RW | **Pemerintah Kecamatan setempat (24 Kecamatan Cilacap)** | 72 Jam | Point / 200 m (Geotag 100 m) | Opsional |
| `CAT-06` | Sekolah & Pendidikan | Dinas Pendidikan dan Kebudayaan (Disdikbud) | 72 Jam | Point / 200 m (Geotag 100 m) | **Direkomendasikan** |
| `CAT-07` | Pungli / Maladministrasi Layanan | Inspektorat Daerah Kabupaten Cilacap | 48 Jam | Point / 200 m (Geotag 100 m) | **Direkomendasikan** |

---

## Siklus Hidup 11 Status Tiket & Otomatisasi Scheduler

Alur status laporan pada backend (`ReportStatus`):

1. `SUBMITTED` (Belum Dikerjakan) -> laporan baru masuk ke Admin Unit.
2. `ASSIGNED` (Ditugaskan) -> Admin Unit menunjuk petugas lapangan.
3. `IN_PROGRESS` (Sedang Dikerjakan) -> petugas mencatat progres lapangan.
4. `SCHEDULED_APBD` (Masuk Anggaran) -> dijadwalkan melalui Jalur 2 APBD beserta milestone.
5. `PENDING_CITIZEN_SIGN_OFF` (Konfirmasi Warga) -> bukti perbaikan diunggah; hitungan mundur Escrow 72 jam aktif.
6. `RESOLVED` (Sudah Selesai) -> disetujui warga atau diputuskan selesai oleh Inspektorat.
7. `AUTO_VERIFIED` (Selesai Otomatis) -> warga tidak merespons hingga 72 jam Escrow berakhir.
8. `DISPUTED` (Perlu Diperiksa) -> warga menolak bukti perbaikan & mengajukan sanggahan ke Inspektorat.
9. `REWORK` (Kerjakan Ulang) -> Inspektorat memenangkan sanggahan warga; tugas dikembalikan ke petugas.
10. `REJECTED` (Ditolak) -> ditolak oleh Admin Unit dengan alasan resmi.
11. `CLOSED` (Ditutup) -> arsip final setelah proses penyelesaian tuntas.

### 4 Perintah Scheduler Otomatis (`pastara-api/routes/console.php`)

| Command | Jadwal | Fungsi |
| --- | --- | --- |
| `php artisan pastara:evaluate-sla` | Setiap 1 menit | Mengevaluasi tenggat SLA, menandai status `is_overdue`, dan mengirim peringatan batas waktu. |
| `php artisan pastara:auto-verify-signoff` | Setiap 1 menit | Mengubah tiket `PENDING_CITIZEN_SIGN_OFF` yang melewati 72 jam tanpa respons menjadi `AUTO_VERIFIED`. |
| `php artisan pastara:evaluate-apbd-milestones` | Setiap hari 00:05 WIB | Mendeteksi keterlambatan milestone APBD dan memberi flag pengawasan untuk Inspektorat. |
| `php artisan pastara:recalculate-scorecard` | Setiap 5 menit | Menghitung ulang skor performa OPD, Inspektorat, dan 24 Kecamatan pada Rapor Dinas. |

---

## Panduan Instalasi & Menjalankan Secara Lokal

### Prasyarat Sistem
- **PHP 8.3+** (dengan ekstensi `pdo_pgsql`, `pgsql`, `gd`, `mbstring`, `fileinfo`, `openssl`, `curl`)
- **Composer 2+**
- **Node.js 20+** & **npm 10+**
- **PostgreSQL 15/16+**

### 1. Clone Repositori & Checkout Branch `develop`
```bash
git clone https://github.com/afifnoer/pastara.git
cd pastara
git checkout develop
```

### 2. Setup Backend (`pastara-api`)
```bash
cd pastara-api
composer install
cp .env.example .env
php artisan key:generate
```

Sesuaikan koneksi PostgreSQL dan URL frontend di `pastara-api/.env`:
```env
APP_URL=http://127.0.0.1:8000
FRONTEND_URL=http://localhost:5173,http://127.0.0.1:5173
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=pastara_db
DB_USERNAME=postgres
DB_PASSWORD=postgres
FILESYSTEM_DISK=public
```

Buat database `pastara_db` di PostgreSQL, lalu jalankan migrasi, seeder simulasi Cilacap, dan symlink storage:
```bash
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

*(Opsional)* Jalankan scheduler lokal pada terminal terpisah:
```bash
php artisan schedule:work
```

### 3. Setup Frontend (`pastara-web`)
Buka terminal baru dari root repositori:
```bash
cd pastara-web
npm install
cp .env.example .env
```

Pastikan isi `pastara-web/.env` terhubung ke backend lokal (Mode `live`):
```env
VITE_API_MODE=live
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```
*(Untuk demo cepat tanpa backend, ubah `VITE_API_MODE=mock`.)*

Jalankan server pengembangan Vite:
```bash
npm run dev -- --host 127.0.0.1 --port 5173
```
Buka **`http://127.0.0.1:5173`** di browser Anda.

### 4. Build dengan Docker (Opsional)
Kedua layanan telah dilengkapi `Dockerfile` siap produksi (`pastara-api/Dockerfile` dan `pastara-web/Dockerfile`):
```bash
# Build Backend Image
docker build -t pastara-api ./pastara-api

# Build Frontend Image (sesuaikan VITE_API_BASE_URL)
docker build -t pastara-web \
  --build-arg VITE_API_MODE=live \
  --build-arg VITE_API_BASE_URL=https://api.domain-anda.id/api/v1 \
  ./pastara-web
```

---

## Akun Demo & Tiket Uji (Mode Live)

Seluruh akun demo hasil `CilacapSimulationSeeder` menggunakan kata sandi **`Pastara2027!`** dan juga tersedia sebagai pintasan satu klik pada halaman `/masuk`:

| Peran | Unit / Wilayah | Email | Kata Sandi |
| --- | --- | --- | --- |
| **Warga Pelapor** | Masyarakat Kabupaten Cilacap | `warga.demo@pastara.id` | `Pastara2027!` |
| **Admin Unit (OPD)** | DPUPR Kab. Cilacap | `admin.dpupr@pastara.id` | `Pastara2027!` |
| **Admin Unit (OPD)** | Dishub Kab. Cilacap | `admin.dishub@pastara.id` | `Pastara2027!` |
| **Admin Unit (OPD)** | DLH Kab. Cilacap | `admin.dlh@pastara.id` | `Pastara2027!` |
| **Admin Unit (OPD)** | Disdikbud Kab. Cilacap | `admin.disdikbud@pastara.id` | `Pastara2027!` |
| **Admin Kecamatan** | Kec. Majenang (dan 23 kecamatan lain: `admin.kec.<slug>@pastara.id`) | `admin.kec.majenang@pastara.id` | `Pastara2027!` |
| **Admin Kecamatan** | Kec. Cilacap Tengah | `admin.kec.cilacap-tengah@pastara.id` | `Pastara2027!` |
| **Petugas Lapangan** | Petugas Teknis DPUPR | `petugas.dpupr@pastara.id` | `Pastara2027!` |
| **Petugas Lapangan** | Petugas Teknis Dishub | `petugas.dishub@pastara.id` | `Pastara2027!` |
| **Petugas Lapangan** | Petugas Teknis DLH | `petugas.dlh@pastara.id` | `Pastara2027!` |
| **Satgas Kecamatan** | Kec. Majenang (`petugas.kec.<slug>@pastara.id`) | `petugas.kec.majenang@pastara.id` | `Pastara2027!` |
| **Inspektorat** | Inspektorat Daerah Kab. Cilacap | `auditor.inspektorat@pastara.id` | `Pastara2027!` |
| **Super Admin** | Administrator Sistem PASTARA | `superadmin@pastara.id` | `Pastara2027!` |

### Tiket Uji Utama (Hasil Seeder)

| Kode Tiket | Skenario | Keterangan |
| --- | --- | --- |
| `PST-ESCROW01` | Konfirmasi Warga (Escrow 72 Jam) | Lampu PJU Jl. Gatot Subroto, lengkap dengan foto sebelum-sesudah. |
| `PST-SADA2027` | Terjadwal APBD (Jalur 2) | Kerusakan jalan Desa Sadabumi dengan jadwal & milestone anggaran. |
| `PST-PURW2027` | Laporan Rahasia Ber-Token | Gunakan token **`TKN-DEMO-2027`** pada halaman `/lacak`. |
| `PST-VETO0001` | Sengketa / Perlu Diperiksa | Sanggahan warga untuk diperiksa pada dashboard Inspektorat (3 foto + peringatan geotag). |
| `PST-DUPL0001` | Deteksi Duplikat & Dukungan | Tumpukan sampah liar Jeruklegi (radius deteksi duplikat + dukungan warga). |

---

## Ringkasan Kelompok Endpoint REST API (`/api/v1`)

| Kelompok | Endpoint Utama |
| --- | --- |
| **Health** | `GET /health` |
| **Autentikasi & Profil** | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/profile`, `POST /auth/avatar`, `DELETE /auth/avatar`, `PUT /auth/password` |
| **Portal Publik** | `GET /public/reference-data`, `GET /public/map-markers`, `GET /public/reports`, `GET /public/reports/{ticket_code}`, `GET /public/scorecard`, `POST /public/track` |
| **Laporan Warga & Escrow** | `GET /reports/nearby`, `POST /reports`, `GET /citizen/reports`, `POST /reports/{id}/upvote`, `PATCH /reports/{id}/watch`, `GET /reports/{ticket_code}`, `GET /dashboard/overview`, `POST /reports/{ticket_code}/sign-off/approve`, `POST /reports/{ticket_code}/sign-off/reject`, `POST /reports/{ticket_code}/rating` |
| **Admin Unit** | `GET /unit/reports`, `GET /unit/reports/{id}`, `GET /unit/officers`, `POST /unit/reports/{id}/assign`, `POST /unit/reports/{id}/schedule-apbd`, `POST /unit/reports/{id}/apbd-milestones`, `POST /unit/reports/{id}/start-execution`, `PATCH /unit/reports/{id}/reassign-officer`, `POST /unit/reports/{id}/reject`, `POST /unit/reports/{id}/reroute` |
| **Petugas Lapangan** | `GET /officer/tasks`, `POST /officer/tasks/{id}/progress`, `POST /officer/tasks/{id}/evidence` |
| **Inspektorat** | `GET /inspectorate/reports`, `POST /inspectorate/disputes/{id}/resolve`, `GET /inspectorate/scorecard` |
| **Notifikasi** | `GET /notifications`, `POST /notifications/read-all` |
| **Super Admin & Audit** | `GET/POST/PATCH /admin/users`, `GET/POST/PATCH /admin/opd-units`, `GET/POST/PATCH /admin/categories`, `GET /admin/reports`, `GET/POST/PATCH /admin/locations`, `GET /admin/audit-logs` |

---

## Pengujian & Kualitas Kode

```bash
# Backend (pastara-api)
cd pastara-api
php artisan test
./vendor/bin/pint --test

# Frontend (pastara-web)
cd pastara-web
npm run lint
npm run test
npm run build
```

---

## Dokumentasi Lanjutan

- **[Manual Book PASTARA (Markdown)](./docs/MANUAL_BOOK_PASTARA.md)**: Panduan pengguna lengkap untuk juri lomba dan operator seluruh peran.
- **[Manual Book PASTARA (PDF Siap Cetak)](./docs/Manual_Book_PASTARA_Cilacap.pdf)**: Versi dokumen cetak dengan halaman sampul, diagram alur kerja, dan 14 tangkapan layar langsung.
- **[Dokumentasi Backend (`pastara-api/README.md`)](./pastara-api/README.md)**
- **[Dokumentasi Frontend (`pastara-web/README.md`)](./pastara-web/README.md)**
