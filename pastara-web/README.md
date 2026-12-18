# PASTARA Web (`pastara-web`)

Frontend Single Page Application (SPA) untuk PASTARA menggunakan React 19, Vite 6, TypeScript, dan Tailwind CSS v4.

Ringkasan proyek dan panduan pengguna tersedia di [../README.md](../README.md) dan [../docs/MANUAL_BOOK.md](../docs/MANUAL_BOOK.md).

## Stack Utama

- React `19.1`, Vite `6.2`, TypeScript `5.8`, React Router `7.5`, Tailwind CSS `4.1`
- Leaflet `1.9` + `leaflet.markercluster` dengan validasi poligon Kabupaten Cilacap (`src/config/cilacapBoundary.ts`)
- `@tanstack/react-query`, `react-hook-form` + `zod`, `recharts`, `framer-motion`, `lucide-react`
- Ekspor laporan `.xlsx` langsung di browser (`src/lib/xlsxBuilder.ts`, `src/lib/exportReports.ts`)
- Vitest `3.1`, React Testing Library, ESLint 9, Prettier (13 berkas tes)

## Daftar 14 Rute (`src/App.tsx`)

- **Publik:** `/` (Beranda), `/peta` (Peta Laporan), `/rapor-opd` (Rapor Dinas), `/lacak` (Lacak Laporan), `/tiket/:code` (Detail Tiket), `/masuk` atau `/login` (Masuk), `/daftar` (Daftar Warga)
- **Semua Peran Login:** `/profil` (Data Pribadi + foto profil, Keamanan & Sandi, Privasi & Hak Akses)
- **Warga:** `/warga` (Dashboard Warga), `/lapor` (Formulir Buat Laporan 4 Langkah)
- **Instansi & Pengelola:** `/admin-unit` (Kotak Masuk Admin Unit), `/petugas` (Tugas Petugas Lapangan), `/inspektorat` (Pengawasan & Audit Inspektorat), `/super-admin` (Pengelolaan Pengguna & Data Master)

## Menjalankan di Lokal

```bash
cd pastara-web
npm install
cp .env.example .env
npm run dev
```

Buka `http://localhost:5173`. Konfigurasi `.env`:

```dotenv
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

- `VITE_API_MODE=live`: terhubung ke backend `pastara-api` memakai Sanctum Bearer token (`pastara_api_token_v1`).
- `VITE_API_MODE=mock`: berjalan mandiri memakai 52 tiket simulasi Cilacap di `localStorage` (`mockPastaraService.ts`).

Pada halaman `/masuk`, panel isi cepat akun uji muncul otomatis saat aplikasi berjalan di mode `mock` atau di luar build produksi (`!import.meta.env.PROD`).

## Akun Uji Login

- **Mode Live (`VITE_API_MODE=live`, kata sandi `Pastara2027!`, email *case-sensitive*):** `warga.demo@pastara.id`, `admin.dpupr@pastara.id`, `admin.dishub@pastara.id`, `admin.dlh@pastara.id`, `admin.disdikbud@pastara.id`, `admin.kec.majenang@pastara.id`, `admin.kec.cilacap-tengah@pastara.id`, `petugas.dpupr@pastara.id`, `petugas.dishub@pastara.id`, `petugas.dlh@pastara.id`, `petugas.disdikbud@pastara.id`, `petugas.kec.majenang@pastara.id`, `auditor.inspektorat@pastara.id`, `superadmin@pastara.id`. Tiket rahasia: `PST-PURW2027` / `TKN-DEMO-2027`.
- **Mode Mock (`VITE_API_MODE=mock`, kata sandi `Pastara2027`):** `warga@cilacap.demo`, `admin.dpupr@cilacap.demo`, `admin.dishub@cilacap.demo`, `admin.kec.majenang@cilacap.demo`, `petugas.dishub@cilacap.demo`, `petugas.dpupr@cilacap.demo`, `inspektorat@cilacap.demo`, `superadmin@cilacap.demo`. Tiket rahasia: `PST-PRD17943` / `TKN-PRW7-9431`.

## Skrip

```bash
npm run dev      # Server pengembangan lokal
npm run build    # Cek TypeScript (tsc -b) dan build produksi Vite
npm run lint     # Cek ESLint
npm run format   # Format kode dengan Prettier
npm test         # Jalankan 13 berkas tes Vitest
```

## Docker

`Dockerfile` menggunakan build multi-stage (`node:22-alpine` ke `nginx:1.27-alpine`) dengan healthcheck `GET /health`. Saat container menyala, `docker/40-env-config.sh` menulis `/usr/share/nginx/html/env-config.js` (`window.__PASTARA_ENV__`) dari environment container `VITE_API_MODE` dan `VITE_API_BASE_URL` tanpa perlu rebuild image.
