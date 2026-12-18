# PASTARA

Aplikasi pengaduan dan penyelesaian layanan publik dua arah untuk Kabupaten Cilacap (24 kecamatan, 50 desa/kelurahan, dan 29 unit kerja). Repositori ini berisi backend REST API (`pastara-api`) dan frontend web (`pastara-web`) dalam satu monorepo.

- **Tim Pengembang:** Nasi Rames Kantin No 7
- **Anggota Tim:** Yaafi Yumana, Afif Nur Faizin, Almas Salsabilla Fidiarti
- **Asal Instansi:** Politeknik Negeri Cilacap

## Dokumentasi

- [Manual Book Penggunaan (Markdown)](./docs/MANUAL_BOOK.md)
- [Manual Book Penggunaan (PDF siap cetak)](./docs/MANUAL_BOOK_PASTARA.pdf)
- [Manual Book Penggunaan (Microsoft Word `.docx`)](./docs/MANUAL_BOOK_PASTARA.docx)
- [Panduan Backend (`pastara-api`)](./pastara-api/README.md)
- [Panduan Frontend (`pastara-web`)](./pastara-web/README.md)

## Fitur Utama

- **Konfirmasi Warga 72 Jam:** Dinas, petugas lapangan, maupun Super Admin tidak dapat menutup laporan secara sepihak. Setelah petugas mengunggah foto hasil perbaikan, pelapor diberi waktu 72 jam untuk membandingkan foto sebelum dan sesudah, lalu menyetujui penyelesaian atau menolaknya disertai foto bukti agar diperiksa Inspektorat Daerah.
- **Penanganan Rutin dan Jadwal Anggaran (APBD):** Laporan operasional ditangani dengan target waktu 24, 48, atau 72 jam sesuai kategori. Proyek perbaikan skala besar dapat dijadwalkan ke tahun anggaran berikutnya lengkap dengan dokumen RKA dan catatan progres berkala, serta dipisahkan dari laporan yang benar-benar selesai fisik pada Rapor Dinas.
- **Peta Wilayah Cilacap dan Cek Laporan Serupa:** Titik laporan divalidasi di dalam batas wilayah Kabupaten Cilacap dan otomatis diarahkan ke dinas atau pemerintah kecamatan terkait. Sistem juga menampilkan laporan aktif serupa di sekitar lokasi agar warga dapat mendukung laporan yang sudah ada.
- **Laporan Rahasia dan Sensor Data Pribadi:** Laporan rahasia tidak tampil di peta maupun daftar publik, menyamarkan identitas pelapor bagi dinas/petugas, dan dilacak memakai kode tiket beserta Token Rahasia. NIK 16 digit dan nomor HP pada uraian laporan otomatis disamarkan.
- **Riwayat Permanen dan Rapor Dinas:** Seluruh perubahan status tercatat permanen. Rapor Dinas menampilkan perbandingan kinerja seluruh OPD dan kecamatan secara terbuka.

## Struktur Folder

```text
.
├── README.md
├── docs/
│   ├── MANUAL_BOOK.md           # Buku panduan pengguna bergambar (GitHub)
│   ├── MANUAL_BOOK_PASTARA.docx # Buku panduan format Microsoft Word (dapat diedit)
│   ├── MANUAL_BOOK_PASTARA.pdf  # Buku panduan versi PDF siap cetak (41 halaman)
│   └── screenshots/             # 13 tangkapan layar asli aplikasi
├── pastara-api/                 # Backend Laravel 13 + PostgreSQL + OpenAPI/Scalar
└── pastara-web/                 # Frontend React 19 + Vite 6 + TypeScript
```

## Menjalankan di Lokal

Prasyarat: PHP `>= 8.3` (ekstensi `pdo_pgsql`, `pgsql`, `gd` WebP, `exif`, `intl`, `mbstring`, `bcmath`, `zip`), Composer 2.x, PostgreSQL `>= 15`, dan Node.js `>= 20`.

### 1. Backend (`pastara-api`)

```bash
cd pastara-api
composer install
cp .env.example .env
php artisan key:generate
```

Buat database PostgreSQL (misalnya `pastara_db`), sesuaikan variabel `DB_*` di `pastara-api/.env`, lalu jalankan:

```bash
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve
```

API aktif di `http://localhost:8000/api/v1` dan dokumentasi API (Scalar) tersedia di `http://localhost:8000/docs`.

### 2. Frontend (`pastara-web`)

Buka terminal baru:

```bash
cd pastara-web
npm install
cp .env.example .env
npm run dev
```

Secara default `pastara-web/.env.example` terhubung ke backend lokal (`VITE_API_MODE=live`). Buka `http://localhost:5173`. Untuk mencoba antarmuka web saja tanpa PostgreSQL dan Laravel, ubah `VITE_API_MODE=mock` di `pastara-web/.env`.

## Akun Uji Login (Mode Live)

`php artisan db:seed` membuat 78 akun simulasi. Seluruh akun menggunakan kata sandi **`Pastara2027!`** (penulisan email memperhatikan huruf besar/kecil):

| Peran | Email | Kata Sandi | Unit Kerja |
|---|---|---|---|
| Warga Pelapor | `warga.demo@pastara.id` | `Pastara2027!` | - |
| Admin Unit (DPUPR) | `admin.dpupr@pastara.id` | `Pastara2027!` | DPUPR |
| Admin Unit (Dishub) | `admin.dishub@pastara.id` | `Pastara2027!` | Dishub |
| Admin Unit (DLH) | `admin.dlh@pastara.id` | `Pastara2027!` | DLH |
| Admin Unit (Disdikbud) | `admin.disdikbud@pastara.id` | `Pastara2027!` | Disdikbud |
| Admin Kecamatan Majenang | `admin.kec.majenang@pastara.id` | `Pastara2027!` | Kec. Majenang |
| Admin Kecamatan Cilacap Tengah | `admin.kec.cilacap-tengah@pastara.id` | `Pastara2027!` | Kec. Cilacap Tengah |
| Petugas Lapangan (DPUPR) | `petugas.dpupr@pastara.id` | `Pastara2027!` | DPUPR |
| Petugas Lapangan (Dishub) | `petugas.dishub@pastara.id` | `Pastara2027!` | Dishub |
| Petugas Lapangan (DLH) | `petugas.dlh@pastara.id` | `Pastara2027!` | DLH |
| Petugas Lapangan (Disdikbud) | `petugas.disdikbud@pastara.id` | `Pastara2027!` | Disdikbud |
| Satgas Kecamatan Majenang | `petugas.kec.majenang@pastara.id` | `Pastara2027!` | Kec. Majenang |
| Auditor Inspektorat | `auditor.inspektorat@pastara.id` | `Pastara2027!` | Inspektorat |
| Super Admin | `superadmin@pastara.id` | `Pastara2027!` | - |

Untuk akun Mode Mock (`@cilacap.demo`), lihat [pastara-web/README.md](./pastara-web/README.md).

## 5 Tiket Contoh Bawaan (Mode Live)

| Kode Tiket | Unit | Skenario |
|---|---|---|
| `PST-SADA2027` | DPUPR | Masuk jadwal anggaran APBD 2027 Q2 lengkap dengan PDF RKA dan progres berkala |
| `PST-PURW2027` | Disdikbud | Laporan rahasia bertoken (token: `TKN-DEMO-2027`) |
| `PST-ESCROW01` | Dishub | Menunggu konfirmasi warga 72 jam dengan foto sebelum dan sesudah |
| `PST-VETO0001` | DPUPR | Sanggahan warga menunggu pemeriksaan Inspektorat (peringatan jarak foto 620 m) |
| `PST-DUPL0001` | DLH | Uji deteksi laporan serupa di Kecamatan Jeruklegi (`-7.6350, 109.0180`) |

## Pengujian dan Docker

```bash
# Backend (38 berkas tes Pest/PHPUnit)
cd pastara-api && php artisan test

# Frontend (13 berkas tes Vitest, lint, dan build)
cd pastara-web && npm test && npm run lint && npm run build
```

Detail konfigurasi produksi dan `Dockerfile` masing-masing layanan tersedia di [pastara-api/README.md](./pastara-api/README.md) dan [pastara-web/README.md](./pastara-web/README.md).
