# PASTARA Web (`pastara-web`)

Aplikasi frontend resmi **PASTARA** (*Sistem Pengaduan & Resolusi Layanan Publik Dua Arah Berbasis Escrow Citizen Sign-Off dan Penegakan SLA — Kabupaten Cilacap*), dikembangkan untuk **Web Application Competition Techcomfest 2027 (SDG 16 — Smart Governance & Public Service)** berdasarkan `PRD_Pastara.pdf` v3.0.

- **Repositori Backend Pendamping:** `pastara-api` (Laravel 13 REST API + Sanctum + PostgreSQL >= 15)

## Teknologi Utama
- **Framework:** React 19 + Vite 6 + TypeScript
- **Styling & Aksesibilitas:** Tailwind CSS v4, `class-variance-authority`, `lucide-react`, `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono` (WCAG 2.1 Level AA)
- **Peta Geospasial:** Leaflet.js + OpenStreetMap + MarkerCluster
- **State & Form:** `@tanstack/react-query`, `react-hook-form`, `zod`, `react-router-dom`
- **Testing & Kualitas Kode:** Vitest, React Testing Library, ESLint, Prettier

## Cara Menjalankan Lokal
```bash
npm install
cp .env.example .env
npm run dev
```

Buka `http://localhost:5173`. Secara default `VITE_API_MODE=mock` aktif menggunakan seeder 52 tiket simulasi Kabupaten Cilacap yang tersimpan di `localStorage`. Untuk menghubungkan ke backend Laravel `pastara-api`, ubah `.env` menjadi `VITE_API_MODE=live` dan atur `VITE_API_BASE_URL`.

## Skrip Verifikasi
```bash
npm run build   # Cek TypeScript & build produksi
npm run lint    # Cek ESLint
npm test        # Jalankan unit & component tests (Vitest)
```

## Akun Uji Resmi (Seluruh Role · Password: `Pastara2027`)
Sesuai aturan keamanan `OS-13` & `SR-022`, perpindahan peran dilakukan melalui halaman **Masuk (`/masuk`)** resmi:
- **Warga:** `warga@cilacap.demo`
- **Admin Unit (DPUPR):** `admin.dpupr@cilacap.demo`
- **Admin Unit (Dishub):** `admin.dishub@cilacap.demo`
- **Admin Unit (Desa Sadabumi):** `admin.desa@cilacap.demo`
- **Petugas Lapangan (Dishub):** `petugas.dishub@cilacap.demo`
- **Inspektorat (Auditor):** `inspektorat@cilacap.demo`
- **Super Admin:** `superadmin@cilacap.demo`
- **Contoh Tiket Rahasia (`SC-05`):** Kode `PST-PRD17943` · Token `TKN-PRW7-9431`
