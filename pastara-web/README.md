# PASTARA Web (`pastara-web`)

Antarmuka frontend Single Page Application untuk **PASTARA Kabupaten Cilacap** yang dibangun menggunakan **React 19**, **TypeScript 5.8**, **Vite 6**, **Tailwind CSS v4**, **Leaflet + MarkerCluster**, **Recharts**, **TanStack Query**, dan **React Hook Form + Zod**.

> Lihat dokumentasi monorepo lengkap di [`../README.md`](../README.md) serta Manual Book di [`../docs/MANUAL_BOOK_PASTARA.md`](../docs/MANUAL_BOOK_PASTARA.md).

## Mode Koneksi API

Aplikasi mendukung dua mode yang diatur melalui file `.env`:

- **Mode Live (`VITE_API_MODE=live`)**: Terhubung penuh ke backend Laravel 13 (`pastara-api`) melalui `VITE_API_BASE_URL` (default `http://127.0.0.1:8000/api/v1`).
- **Mode Mock (`VITE_API_MODE=mock`)**: Berjalan mandiri dengan dataset simulasi Cilacap di browser tanpa memerlukan server backend.

```env
VITE_API_MODE=live
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env
npm run dev -- --host 127.0.0.1 --port 5173
```

## Skrip Tersedia

| Perintah | Keterangan |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Vite |
| `npm run build` | Pemeriksaan tipe TypeScript (`tsc -b`) dan build produksi Vite |
| `npm run preview` | Pratinjau hasil build produksi secara lokal |
| `npm run lint` | Pemeriksaan linting ESLint |
| `npm run format` | Pemformatan kode dengan Prettier |
| `npm run test` | Menjalankan unit test dengan Vitest |

## Rute Utama Aplikasi

- **Portal Publik**: `/` (Beranda & Peta Laporan Selesai), `/peta` (Peta Laporan Berjalan + Filter Modal), `/rapor-opd` (Rapor Kinerja Dinas & Kecamatan), `/lacak` (Lacak Tiket Publik & Rahasia), `/tiket/:code` (Detail Tiket, Slider Before-After, Konfirmasi Escrow & Rating).
- **Autentikasi & Profil**: `/masuk` (termasuk pintasan akun demo), `/daftar`, `/profil` (Data Pribadi + Unggah/Hapus Foto Profil ke Database, Keamanan & Sandi, Privasi & Hak Akses).
- **Ruang Kerja Peran**: `/warga`, `/lapor`, `/admin-unit`, `/petugas`, `/inspektorat`, `/super-admin`. Seluruh ruang kerja dilengkapi sidebar responsif, avatar profil pojok kanan atas, dan panel accordion **Konfirmasi Warga** yang dapat dilipat.

## Akun Demo (Mode Live)

Kata sandi seluruh akun demo: **`Pastara2027!`**

- Warga: `warga.demo@pastara.id`
- Admin Unit OPD: `admin.dpupr@pastara.id`, `admin.dishub@pastara.id`, `admin.dlh@pastara.id`, `admin.disdikbud@pastara.id`
- Admin Kecamatan (24 Kecamatan): `admin.kec.majenang@pastara.id`, `admin.kec.cilacap-tengah@pastara.id` (`admin.kec.<slug>@pastara.id`)
- Petugas Lapangan: `petugas.dpupr@pastara.id`, `petugas.dishub@pastara.id`, `petugas.dlh@pastara.id`, `petugas.kec.majenang@pastara.id`
- Inspektorat: `auditor.inspektorat@pastara.id`
- Super Admin: `superadmin@pastara.id`
