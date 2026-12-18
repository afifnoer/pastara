# MANUAL BOOK APLIKASI PASTARA KABUPATEN CILACAP

**Platform Aspirasi & Transparansi Infrastruktur Warga**

| Informasi Dokumen | Keterangan |
| --- | --- |
| **Nama Aplikasi** | PASTARA (Platform Aspirasi & Transparansi Infrastruktur Warga) Kabupaten Cilacap |
| **Kategori Lomba** | Web Application Competition Techcomfest 2027 |
| **Versi Acuan Kode** | Branch `develop` (Commit `4ea3be3`) |
| **Tim Pengembang** | *(Isi Nama Tim Anda)* |
| **Institusi / Asal** | *(Isi Nama Universitas / Sekolah Anda)* |
| **Bahasa Dokumen** | Bahasa Indonesia |

---

## Daftar Isi

1. [BAB 1: Pendahuluan & Gambaran Umum Sistem](#bab-1-pendahuluan--gambaran-umum-sistem)
2. [BAB 2: Arsitektur Peran (RBAC), Kategori & Siklus Hidup Laporan](#bab-2-arsitektur-peran-rbac-kategori--siklus-hidup-laporan)
3. [BAB 3: Panduan Memulai, Autentikasi & Pengaturan Profil](#bab-3-panduan-memulai-autentikasi--pengaturan-profil)
4. [BAB 4: Panduan Portal Transparansi Publik (Tanpa Login)](#bab-4-panduan-portal-transparansi-publik-tanpa-login)
5. [BAB 5: Panduan Operasional Warga Pelapor](#bab-5-panduan-operasional-warga-pelapor)
6. [BAB 6: Panduan Operasional Perangkat Daerah (Admin Unit & Petugas Lapangan)](#bab-6-panduan-operasional-perangkat-daerah-admin-unit--petugas-lapangan)
7. [BAB 7: Panduan Pengawasan & Administrasi Sistem (Inspektorat & Super Admin)](#bab-7-panduan-pengawasan--administrasi-sistem-inspektorat--super-admin)
8. [BAB 8: Pemecahan Masalah (Troubleshooting), FAQ & Glosarium](#bab-8-pemecahan-masalah-troubleshooting-faq--glosarium)

---

## BAB 1: Pendahuluan & Gambaran Umum Sistem

### 1.1 Latar Belakang & Tujuan

Pelayanan pengaduan infrastruktur dan fasilitas publik di tingkat kabupaten sering menghadapi empat persoalan utama: laporan ditutup sepihak tanpa bukti nyata di lapangan, penanganan darurat tercampur dengan proyek besar yang menunggu penganggaran APBD, ketakutan warga melaporkan indikasi pungli atau maladministrasi, serta ketiadaan indikator kinerja unit kerja yang terbuka bagi publik.

**PASTARA Kabupaten Cilacap** hadir sebagai platform web terpadu yang menghubungkan masyarakat, Organisasi Perangkat Daerah (OPD), 24 Pemerintah Kecamatan, Petugas Lapangan, Inspektorat Daerah, dan Super Admin dalam satu alur kerja yang terukur dan dapat diaudit.

### 1.2 Empat Pilar Utama Sistem

1. **Escrow Konfirmasi Warga (72 Jam)**
   Laporan yang diklaim selesai oleh petugas tidak langsung berstatus selesai. Petugas wajib mengunggah 1-3 foto bukti hasil perbaikan beserta keterangan minimal 20 karakter. Tiket masuk ke status **Konfirmasi Warga** (`PENDING_CITIZEN_SIGN_OFF`) selama 72 jam. Warga pelapor memiliki hak penuh untuk menyetujui perbaikan beserta memberi rating, atau menolak dan mengajukan sanggahan dengan foto bukti agar diperiksa Inspektorat. Apabila tidak ada respons warga hingga 72 jam berakhir, scheduler sistem menutup tiket sebagai **Selesai Otomatis** (`AUTO_VERIFIED`).
2. **Pemisahan Jalur 1 (Operasional) vs Jalur 2 (Terjadwal APBD)**
   Admin Unit wajib memilah laporan secara jujur:
   - **Jalur 1 (Tugaskan Petugas)**: Untuk perbaikan operasional/rutin dengan target SLA 24, 48, atau 72 jam.
   - **Jalur 2 (Masuk Anggaran / APBD)**: Untuk pekerjaan berskala besar yang memerlukan dokumen penganggaran dan tahapan (*milestone*). Tiket APBD dipisahkan pada Rapor Kinerja sehingga tidak menggelembungkan statistik penyelesaian fisik.
3. **Mode Rahasia Ber-Token untuk Laporan Sensitif**
   Laporan pada kategori sensitif (seperti *Sekolah & Pendidikan* dan *Pungli / Maladministrasi Layanan*) dapat dikirim dalam **Mode Rahasia**. Laporan tidak muncul di peta publik, identitas pelapor disembunyikan, dan akses pelacakan maupun konfirmasi dikunci menggunakan kombinasi **Kode Tiket (`PST-...`)** dan **Kode Rahasia (`TKN-...`)** yang di-hash di sisi server.
4. **Rapor Kinerja Dinas & Kecamatan Otomatis**
   Publik dapat memantau peringkat dan nilai setiap OPD, Inspektorat, dan 24 Kecamatan pada halaman `/rapor-opd`. Skor dihitung otomatis dari tiga komponen objektif: **Ketepatan Waktu SLA (50%)**, **Tingkat Selesai Fisik (30%)**, dan **Tanpa Penolakan/Sanggahan Ulang (20%)**.

### 1.3 Prasyarat Perangkat & Lingkungan Pengguna

- **Browser yang Didukung**: Google Chrome, Microsoft Edge, Mozilla Firefox, atau Safari versi terbaru (desktop maupun perangkat seluler).
- **Layanan Lokasi (GPS)**: Direkomendasikan aktif saat warga menggunakan tombol *Gunakan Lokasi Saya* pada formulir `/lapor` atau saat petugas melampirkan koordinat bukti perbaikan.
- **Format & Batas Unggahan Foto**:
  - Foto laporan, foto progres, foto bukti perbaikan, dan foto sanggahan: format `JPG`, `PNG`, atau `WebP` (maksimal 3 foto per unggahan, batas 5 MB per file).
  - Foto profil pengguna: format `JPG`, `PNG`, atau `WebP` (maksimal 2 MB, otomatis dikonversi menjadi WebP `384x384` dan disimpan di database).

---

## BAB 2: Arsitektur Peran (RBAC), Kategori & Siklus Hidup Laporan

### 2.1 Matriks Peran Pengguna (Role-Based Access Control)

| Peran | Rute Utama | Wewenang Utama | Batasan Penting |
| --- | --- | --- | --- |
| **Publik / Tamu** | `/`, `/peta`, `/rapor-opd`, `/lacak`, `/tiket/:code` | Melihat beranda & peta laporan selesai, menjelajah peta laporan berjalan, melihat rapor kinerja, melacak tiket publik & rahasia (dengan token). | Tidak dapat membuat laporan, memberi dukungan (`Dukung`), atau mengakses ruang kerja internal. |
| **Warga Pelapor** | `/warga`, `/lapor`, `/profil` | Membuat laporan baru, mendukung & memantau laporan publik, menyetujui/menyanggah bukti perbaikan (Escrow 72 jam), memberi rating, mengubah profil & foto profil. | Tidak dapat mendisposisi tiket atau melihat laporan rahasia milik pelapor lain. |
| **Admin Unit (OPD & 24 Kecamatan)** | `/admin-unit`, `/profil` | Memverifikasi tiket masuk pada unitnya, menugaskan/mengganti petugas, menjadwalkan APBD + milestone, memulai pengerjaan APBD, mengalihkan dinas (`reroute`), atau menolak laporan tidak valid. | Tidak dapat menutup tiket secara sepihak tanpa melalui Escrow Warga; hanya melihat tiket unit kerjanya. |
| **Petugas Lapangan** | `/petugas`, `/profil` | Melihat tugas aktif & tugas dikerjakan ulang, membuka navigasi Google Maps, mencatat progres + foto progres (Tab 1), dan mengirim 1-3 foto bukti hasil perbaikan (Tab 2). | Hanya melihat tiket yang ditugaskan kepada dirinya. |
| **Inspektorat Daerah** | `/inspektorat`, `/profil` | Memeriksa antrean sengketa (*Perlu Diperiksa*) melalui perbandingan 3 foto, memantau tiket lewat batas waktu SLA & keterlambatan APBD, menerbitkan putusan audit, serta meninjau rapor & audit log. | Bertindak sebagai auditor independen; tidak melakukan eksekusi fisik di lapangan. |
| **Super Admin** | `/super-admin`, `/profil` | Mengelola pengguna (tambah akun & reset sandi via modal kredensial sekali tampil), master Dinas/Unit, Kategori SLA, Wilayah (24 Kecamatan & Desa), memantau seluruh tiket, dan Aktivitas Sistem. | **Escrow Guard**: Tidak memiliki hak menutup atau mengubah status penyelesaian laporan warga. |

### 2.2 Tabel 7 Kategori Laporan & Routing Otomatis

Setiap laporan yang dikirim warga otomatis diarahkan ke unit kerja terkait sesuai kategori dan wilayah kecamatan di Kabupaten Cilacap:

| Kode | Nama Kategori | Unit Tujuan Otomatis | Target SLA | Geometri & Radius Duplikat | Rekomendasi Rahasia |
| --- | --- | --- | --- | --- | --- |
| `CAT-01` | Jalan & Jembatan Rusak | DPUPR Kabupaten Cilacap | 72 Jam | Linear / 750 m (Geotag 500 m) | Tidak |
| `CAT-02` | Lampu Jalan, Rambu & Lalu Lintas | Dishub Kabupaten Cilacap | 24 Jam | Point / 200 m (Geotag 100 m) | Tidak |
| `CAT-03` | Sampah & Pohon | DLH Kabupaten Cilacap | 48 Jam | Point / 200 m (Geotag 100 m) | Tidak |
| `CAT-04` | Saluran/Drainase & Banjir Lingkungan | DPUPR Kabupaten Cilacap | 72 Jam | Linear / 750 m (Geotag 500 m) | Tidak |
| `CAT-05` | Fasilitas Lingkungan RT/RW | **Pemerintah Kecamatan setempat (24 Kecamatan)** | 72 Jam | Point / 200 m (Geotag 100 m) | Tidak |
| `CAT-06` | Sekolah & Pendidikan | Disdikbud Kabupaten Cilacap | 72 Jam | Point / 200 m (Geotag 100 m) | **Ya** |
| `CAT-07` | Pungli / Maladministrasi Layanan | Inspektorat Daerah Kabupaten Cilacap | 48 Jam | Point / 200 m (Geotag 100 m) | **Ya** |

### 2.3 Diagram Alur Kerja End-to-End

```mermaid
flowchart TD
    A["Warga Buat Laporan (/lapor)<br/>Validasi Poligon Cilacap & Cek Duplikat"] --> B["SUBMITTED<br/>Belum Dikerjakan (Auto-Route OPD / 24 Kecamatan)"]
    B --> C{"Verifikasi Admin Unit<br/>(/admin-unit)"}
    C -->|"Jalur 1: Tugaskan Petugas"| D["ASSIGNED<br/>Ditugaskan ke Petugas"]
    C -->|"Jalur 2: Masuk Anggaran"| E["SCHEDULED_APBD<br/>Jadwal & Milestone APBD"]
    C -->|"Alihkan Dinas"| B
    C -->|"Tolak Laporan"| R["REJECTED<br/>Ditolak Resmi"]
    E -->|"Mulai Eksekusi Anggaran"| D
    D --> F["IN_PROGRESS<br/>Petugas Update Progres + Foto (Tab 1)"]
    F --> G["PENDING_CITIZEN_SIGN_OFF<br/>Petugas Kirim 1-3 Foto Bukti (Tab 2)<br/>Escrow 72 Jam Aktif"]
    G -->|"Warga Setuju + Rating"| H["RESOLVED<br/>Sudah Selesai"]
    G -->|"Lewat 72 Jam Tanpa Respons<br/>(Scheduler Auto-Verify)"| I["AUTO_VERIFIED<br/>Selesai Otomatis"]
    G -->|"Warga Tolak + Foto Sanggahan"| J["DISPUTED<br/>Perlu Diperiksa Inspektorat"]
    J --> K{"Sidang 3 Foto Inspektorat<br/>(/inspektorat)"}
    K -->|"Warga Benar"| L["REWORK<br/>Kerjakan Ulang oleh Petugas"]
    L --> G
    K -->|"Dinas Benar"| H
```

### 2.4 Daftar 11 Status Tiket & Otomatisasi Scheduler

| No | Status Backend | Label Antarmuka | Keterangan |
| --- | --- | --- | --- |
| 1 | `SUBMITTED` | Belum Dikerjakan | Laporan baru diterima sistem dan menunggu verifikasi Admin Unit. |
| 2 | `ASSIGNED` | Ditugaskan | Admin Unit telah menunjuk petugas lapangan penanggung jawab. |
| 3 | `IN_PROGRESS` | Sedang Dikerjakan | Petugas sedang mengerjakan laporan di lapangan dan mencatat progres. |
| 4 | `SCHEDULED_APBD` | Masuk Anggaran | Pekerjaan dijadwalkan pada anggaran APBD dengan dokumen dan milestone. |
| 5 | `PENDING_CITIZEN_SIGN_OFF` | Konfirmasi Warga | Bukti hasil perbaikan telah diunggah; warga memiliki waktu 72 jam untuk konfirmasi. |
| 6 | `RESOLVED` | Sudah Selesai | Disetujui warga atau diputuskan selesai secara sah oleh Inspektorat. |
| 7 | `AUTO_VERIFIED` | Selesai Otomatis | Ditutup otomatis oleh scheduler setelah batas konfirmasi 72 jam tanpa respons. |
| 8 | `DISPUTED` | Perlu Diperiksa | Warga menolak hasil perbaikan dengan foto sanggahan; masuk antrean Inspektorat. |
| 9 | `REWORK` | Kerjakan Ulang | Inspektorat memenangkan sanggahan warga; petugas wajib memperbaiki ulang. |
| 10 | `REJECTED` | Ditolak | Laporan ditolak Admin Unit disertai alasan resmi yang dapat dibaca pelapor. |
| 11 | `CLOSED` | Ditutup | Status arsip final siklus laporan. |

Empat perintah scheduler otomatis yang berjalan di backend (`pastara-api/routes/console.php`):
- `pastara:evaluate-sla` (setiap 1 menit): Memantau tenggat SLA dan menandai tiket yang melewati batas waktu (`is_overdue`).
- `pastara:auto-verify-signoff` (setiap 1 menit): Menyelesaikan otomatis tiket Escrow yang telah melewati 72 jam tanpa respons warga.
- `pastara:evaluate-apbd-milestones` (setiap hari pukul 00:05 WIB): Mendeteksi keterlambatan target milestone APBD untuk pengawasan Inspektorat.
- `pastara:recalculate-scorecard` (setiap 5 menit): Menghitung ulang skor performa seluruh OPD, Inspektorat, dan 24 Kecamatan pada Rapor Dinas.

---

## BAB 3: Panduan Memulai, Autentikasi & Pengaturan Profil

### 3.1 Daftar Akun Demo & Tiket Uji (Mode Live)

Untuk keperluan pengujian aplikasi maupun penjurian lomba, `CilacapSimulationSeeder` menyediakan akun uji lengkap untuk seluruh peran dengan kata sandi seragam **`Pastara2027!`**:

| Peran | Unit / Keterangan | Email | Kata Sandi |
| --- | --- | --- | --- |
| **Warga Pelapor** | Masyarakat Kabupaten Cilacap | `warga.demo@pastara.id` | `Pastara2027!` |
| **Admin Unit OPD** | DPUPR Kab. Cilacap | `admin.dpupr@pastara.id` | `Pastara2027!` |
| **Admin Unit OPD** | Dishub Kab. Cilacap | `admin.dishub@pastara.id` | `Pastara2027!` |
| **Admin Unit OPD** | DLH Kab. Cilacap | `admin.dlh@pastara.id` | `Pastara2027!` |
| **Admin Unit OPD** | Disdikbud Kab. Cilacap | `admin.disdikbud@pastara.id` | `Pastara2027!` |
| **Admin Kecamatan** | Kec. Majenang (pola 24 Kec: `admin.kec.<slug>@pastara.id`) | `admin.kec.majenang@pastara.id` | `Pastara2027!` |
| **Admin Kecamatan** | Kec. Cilacap Tengah | `admin.kec.cilacap-tengah@pastara.id` | `Pastara2027!` |
| **Petugas Lapangan** | Petugas Teknis DPUPR | `petugas.dpupr@pastara.id` | `Pastara2027!` |
| **Petugas Lapangan** | Petugas Teknis Dishub | `petugas.dishub@pastara.id` | `Pastara2027!` |
| **Petugas Lapangan** | Petugas Teknis DLH | `petugas.dlh@pastara.id` | `Pastara2027!` |
| **Satgas Kecamatan** | Satgas Kec. Majenang (`petugas.kec.<slug>@pastara.id`) | `petugas.kec.majenang@pastara.id` | `Pastara2027!` |
| **Auditor Inspektorat** | Inspektorat Daerah Kab. Cilacap | `auditor.inspektorat@pastara.id` | `Pastara2027!` |
| **Super Admin** | Administrator Sistem PASTARA | `superadmin@pastara.id` | `Pastara2027!` |

**Tiket Uji Bawaan (Live Seeder):**
- `PST-ESCROW01`: Lampu PJU Jl. Gatot Subroto (status *Konfirmasi Warga*, siap uji Slider Before-After & Escrow 72 jam).
- `PST-SADA2027`: Kerusakan jalan Desa Sadabumi (status *Masuk Anggaran / APBD* lengkap dengan milestone).
- `PST-PURW2027`: Laporan rahasia sekolah Purwodadi (gunakan Kode Rahasia **`TKN-DEMO-2027`** pada halaman `/lacak`).
- `PST-VETO0001`: Tiket sengketa *Perlu Diperiksa* oleh Inspektorat (3 foto + peringatan jarak geotag 620 m).
- `PST-DUPL0001`: Tumpukan sampah liar Jeruklegi (untuk menguji fitur dukungan dan deteksi duplikat radius).

### 3.2 Masuk (`/masuk`) & Pendaftaran Akun Warga (`/daftar`)

1. Klik tombol **Masuk** pada bilah navigasi kanan atas atau buka `/masuk`. Halaman masuk tampil bersih tanpa navbar/footer agar fokus pada formulir, dilengkapi tombol kembali ke Beranda.
2. Masukkan **Email** dan **Kata Sandi**, atau klik langsung salah satu pintasan **Akun Demo** yang tersedia di halaman untuk mengisi kredensial secara cepat.
3. Klik tombol **Masuk**. Sistem otomatis mengarahkan Anda ke ruang kerja sesuai peran (`/warga`, `/admin-unit`, `/petugas`, `/inspektorat`, atau `/super-admin`).
4. Bagi warga baru, klik tautan **Daftar sekarang** menuju `/daftar`, isi nama lengkap, email aktif (sistem menampilkan peringatan jelas jika email sudah terdaftar), nomor HP, dan kata sandi (minimal 8 karakter berisi huruf dan angka).

![Halaman Masuk PASTARA](./images/07-masuk.png)
*Gambar 1: Halaman Masuk (`/masuk`) dengan formulir autentikasi terfokus dan pintasan Akun Demo.*

### 3.3 Mengelola Profil, Foto Profil Berbasis Database & Navigasi Ruang Kerja (`/profil`)

Setiap pengguna yang sudah masuk dapat membuka halaman `/profil` dengan mengklik avatar atau nama akun di pojok kanan atas.

![Halaman Profil & Data Pribadi](./images/10-profil.png)
*Gambar 2: Halaman Profil (`/profil`) dengan tombol tunggal Unggah Foto pada banner identitas, 3 tab pengaturan, dan accordion Konfirmasi Warga di sidebar kiri bawah.*

Fitur utama pada halaman `/profil`:
1. **Banner Identitas & Foto Profil (Tersimpan di Database)**:
   - Klik tombol **Unggah Foto** di sisi kanan banner identitas, lalu pilih file `JPG`, `PNG`, atau `WebP` (maksimal 2 MB).
   - Server mengonversi gambar menjadi WebP `384x384` dan menyimpannya pada kolom `users.avatar_path`. Foto profil langsung tersinkronisasi ke avatar pojok kanan atas di seluruh halaman (`AppShell` maupun `WorkspaceShell`).
   - Jika foto profil sudah terpasang, tombol **Hapus Foto** tersedia untuk menghapus foto dari database dan kembali menampilkan inisial nama.
2. **Tab Data Pribadi**: Memperbarui nama lengkap dan nomor HP/WhatsApp (nomor telepon disamarkan otomatis di ruang publik, misal `0812****001`). Email dan peran hanya dapat diubah oleh Super Admin.
3. **Tab Keamanan & Sandi**: Mengganti kata sandi secara mandiri dengan indikator validasi real-time (minimal 8 karakter, memuat huruf, memuat angka, dan konfirmasi cocok).
4. **Tab Privasi & Hak Akses**: Menampilkan ringkasan penyamaran data publik dan daftar kewenangan peran akun Anda.
5. **Sidebar Ruang Kerja & Accordion Konfirmasi Warga**: Di pojok kiri bawah seluruh halaman ruang kerja terdapat panel **Konfirmasi Warga** yang dapat diklik untuk dibuka atau dilipat (*collapsible accordion*) agar area navigasi sidebar tetap lega.

---

## BAB 4: Panduan Portal Transparansi Publik (Tanpa Login)

Seluruh halaman pada bab ini dapat diakses bebas oleh masyarakat umum maupun juri tanpa perlu masuk akun.

### 4.1 Beranda & Peta Laporan yang Sudah Selesai (`/` dan `/#peta-selesai`)

Halaman Beranda (`/`) menyajikan ringkasan nilai utama PASTARA secara langsung:
- **Hero & Interaksi Cepat**: Headline utama, tombol **Buat Laporan**, kotak **Lacak Laporan** (beserta tautan **Lacak dengan token** untuk tiket rahasia), serta kartu interaktif perbandingan foto **Sebelum vs Sesudah** yang dapat digeser (*Before-After Slider*).
- **Cara Kerja PASTARA**: Ringkasan tiga langkah sederhana hingga tuntas.
- **Laporan Terbaru di Cilacap**: Kisi kartu laporan terbaru dengan bingkai foto rasio `16:10` yang seragam.
- **Peta Laporan yang Sudah Selesai (`#peta-selesai`)**: Peta khusus seluruh laporan yang telah diverifikasi tuntas (`RESOLVED` / `AUTO_VERIFIED`), dilengkapi filter kategori agar warga dapat memverifikasi langsung hasil perbaikan di wilayahnya.

![Beranda PASTARA](./images/01-beranda-hero.png)
*Gambar 3: Halaman Beranda (`/`) menampilkan slider Before-After interaktif dan pencarian kode tiket cepat.*

![Peta Laporan yang Sudah Selesai di Beranda](./images/02-beranda-peta-selesai.png)
*Gambar 4: Bagian Peta Laporan yang Sudah Selesai (`/#peta-selesai`) di halaman Beranda lengkap dengan filter kategori.*

### 4.2 Peta Laporan Berjalan (`/peta`)

Halaman `/peta` menampilkan sebaran spasial laporan aktif di seluruh wilayah Kabupaten Cilacap menggunakan **Leaflet + OpenStreetMap + MarkerCluster**.

![Peta Laporan Berjalan Cilacap](./images/03-peta-laporan.png)
*Gambar 5: Halaman Peta Laporan (`/peta`) dengan pencarian, 5 kategori infrastruktur publik, tombol Filter modal, dan legenda warna titik kategori.*

Langkah penggunaan:
1. **Cari Laporan**: Ketik nama jalan, desa, atau kode tiket `PST-...` pada kolom pencarian di panel kiri.
2. **Filter Kategori Cepat**: Pilih chip kategori (`Semua`, `Jalan & Jembatan`, `Lampu & Lalu Lintas`, `Sampah & Pohon`, `Drainase & Banjir`, `Fasilitas RT/RW`). Laporan kategori sensitif yang bersifat rahasia tidak ditampilkan di peta publik. Untuk laporan yang sudah selesai, klik tautan **Laporan selesai ada di Beranda ->**.
3. **Filter Lanjutan (Modal Filter)**: Klik tombol **Filter** di sebelah kanan kolom pencarian untuk membuka modal filter yang lapang berisi pilihan:
   - **Status Laporan**
   - **Kecamatan** (24 Kecamatan Kabupaten Cilacap)
   - **Urutkan Berdasarkan**: *Terbaru*, *Dukungan Terbanyak*, atau *Tenggat SLA*
   - **Hanya Melewati Batas Waktu** (Overdue SLA)
4. **Inspeksi Titik Peta**: Klik marker berwarna pada peta atau item di daftar kiri untuk melihat kartu pratinjau ringkas, tombol **Dukung**, serta tombol **Lihat Detail** menuju `/tiket/:code`.

### 4.3 Rapor Kinerja Dinas & Kecamatan (`/rapor-opd`)

Halaman `/rapor-opd` menyajikan evaluasi terbuka atas kinerja seluruh OPD, Inspektorat, dan 24 Pemerintah Kecamatan di Kabupaten Cilacap.

![Rapor Kinerja Dinas](./images/04-rapor-dinas.png)
*Gambar 6: Halaman Rapor Kinerja Dinas (`/rapor-opd`) dengan KPI ring, filter OPD & Kecamatan, dan grafik batang horizontal.*

Elemen penting pada halaman ini:
- **Filter Periode & Jenis Unit**: Pilih periode evaluasi dan saring unit kerja melalui tab **Semua**, **OPD & Inspektorat**, atau **Kecamatan**.
- **Tiga Indikator Ring**: *Rata-Rata Skor Layanan*, *Unit dengan Skor Tertinggi*, dan persentase *Benar-Benar Selesai* (memisahkan jumlah selesai fisik dari jumlah menunggu anggaran APBD).
- **Grafik Distribusi Status per Unit**: Menampilkan proporsi *Tuntas Fisik* (hijau), *Proses & Escrow* (oranye), *Terjadwal APBD (Terpisah)* (biru), dan *Sengketa / Audit* (merah).
- **Rincian Tabel Skor**: Bobot penilaian transparan: **Ketepatan Waktu SLA (50%)**, **Selesai Fisik (30%)**, dan **Tanpa Penolakan Ulang (20%)**.

### 4.4 Lacak Laporan (`/lacak`) & Detail Tiket (`/tiket/:code`)

1. Buka `/lacak`, masukkan kode tiket (contoh publik: `PST-ESCROW01` atau `PST-SADA2027`), lalu klik **Lacak Laporan**.
2. Untuk **Laporan Rahasia** (contoh: `PST-PURW2027`), sistem otomatis meminta **Kode Rahasia** (`TKN-DEMO-2027`). Setelah tervalidasi, halaman detail tiket rahasia terbuka secara aman.
3. Pada halaman Detail Tiket (`/tiket/:code`), pengguna dapat memeriksa:
   - Status terkini, unit penanggung jawab, target SLA, serta hitungan mundur Escrow 72 jam.
   - Galeri foto laporan awal, foto progres lapangan, perbandingan **Sebelum-Sesudah** interaktif, jadwal & milestone APBD (jika Jalur 2), serta linimasa riwayat aktivitas tiket.
   - Tombol kembali akan mengembalikan pengguna ke halaman atau tab daftar laporan sebelumnya (berkat penyimpanan parameter `?tab=` pada URL).

![Halaman Lacak Laporan](./images/05-lacak-laporan.png)
*Gambar 7: Halaman Lacak Laporan (`/lacak`) untuk pelacakan tiket publik maupun rahasia ber-token.*

![Halaman Detail Tiket](./images/06-detail-tiket.png)
*Gambar 8: Halaman Detail Tiket (`/tiket/PST-ESCROW01`) menampilkan perbandingan foto perbaikan dan status Konfirmasi Warga.*

---

## BAB 5: Panduan Operasional Warga Pelapor

### 5.1 Dashboard Warga (`/warga`)

Setelah masuk menggunakan akun Warga (`warga.demo@pastara.id`), Anda akan melihat ruang kerja dengan 4 menu di sidebar:
- **Dashboard**: Ringkasan statistik laporan Anda, banner prioritas apabila ada tiket yang menunggu **Konfirmasi Warga (72 Jam)**, serta daftar laporan terbaru.
- **Laporan Saya**: Daftar seluruh laporan yang Anda kirimkan (publik maupun rahasia).
- **Laporan Dipantau**: Daftar laporan publik milik warga lain yang Anda dukung atau pantau perkembangannya.
- **Semua Tiket**: Gabungan seluruh laporan yang berkaitan dengan akun Anda.

![Dashboard Warga Pelapor](./images/08-dashboard-warga.png)
*Gambar 9: Dashboard Warga (`/warga`) menampilkan ringkasan status laporan dan tombol akses cepat Buat Laporan.*

### 5.2 Membuat Laporan Baru (`/lapor`)

Klik tombol **+ Buat Laporan** di pojok kanan atas untuk membuka formulir `/lapor`.

![Halaman Buat Laporan Baru](./images/09-buat-laporan.png)
*Gambar 10: Formulir Buat Laporan Baru (`/lapor`) dengan peta interaktif batas Kabupaten Cilacap dan deteksi duplikat otomatis.*

Langkah pengisian formulir:
1. **Pilih Kategori Masalah**: Pilih salah satu dari 7 kategori. Sistem langsung menampilkan unit kerja tujuan otomatis (misalnya `CAT-05` akan diarahkan ke Pemerintah Kecamatan sesuai lokasi) dan memberi saran **Mode Rahasia** untuk kategori sensitif (`CAT-06` dan `CAT-07`).
2. **Tentukan Lokasi di Peta Cilacap**:
   - Klik langsung titik lokasi pada peta, atau tekan tombol **Gunakan Lokasi Saya** untuk mengambil koordinat GPS perangkat dan menyinkronkan dropdown **Kecamatan** serta **Desa/Kelurahan** secara otomatis.
   - Sistem memvalidasi bahwa titik berada di dalam poligon batas resmi **Kabupaten Cilacap**.
3. **Deteksi Duplikat Otomatis**: Jika terdapat laporan aktif pada kategori serupa di dalam radius (200 m untuk point / 750 m untuk linear), sistem menampilkan daftar laporan terdekat. Anda dapat memilih **Dukung Laporan Tersebut** untuk menambah prioritas atau tetap melanjutkan membuat laporan baru.
4. **Isi Judul, Deskripsi & Unggah Foto Bukti**: Tulis judul singkat yang jelas, uraian kondisi lapangan, dan unggah 1-3 foto bukti (`JPG`/`PNG`/`WebP`, maks. 5 MB per foto).
5. **Opsi Mode Rahasia (Opsional)**: Aktifkan sakelar **Mode Rahasia** bila laporan bersifat sensitif. Setelah dikirim, **salin dan simpan Kode Rahasia (`TKN-XXXX-XXXX`)** yang hanya ditampilkan satu kali oleh sistem.

### 5.3 Mendukung, Konfirmasi Escrow 72 Jam & Memberi Rating

- **Dukung & Pantau**: Pada laporan publik di `/peta` atau `/tiket/:code`, warga dapat menekan tombol **Dukung** (upvote) dan **Pantau** (watch) agar menerima notifikasi pembaruan.
- **Menyetujui Perbaikan (Escrow)**: Ketika petugas telah mengirim bukti hasil dan status tiket menjadi **Konfirmasi Warga**, buka detail tiket Anda, bandingkan foto Sebelum dan Sesudah, lalu klik **Setujui Penyelesaian**. Anda kemudian dapat mengisi **Micro-Rating** (1-5 bintang untuk *Kecepatan Penanganan* dan *Kualitas Hasil Fisik*) beserta ulasan singkat.
- **Menolak & Mengajukan Sanggahan**: Jika perbaikan belum sesuai fakta lapangan, klik **Tolak & Ajukan Sanggahan**, isi alasan sanggahan, dan unggah minimal 1 foto bukti kondisi terkini di lapangan. Tiket otomatis berpindah ke status **Perlu Diperiksa** (`DISPUTED`) untuk disidangkan oleh Inspektorat Daerah.

---

## BAB 6: Panduan Operasional Perangkat Daerah (Admin Unit & Petugas Lapangan)

### 6.1 Dashboard Admin Unit OPD & 24 Kecamatan (`/admin-unit`)

Masuk menggunakan akun Admin Unit (misal `admin.dpupr@pastara.id` untuk OPD atau `admin.kec.majenang@pastara.id` untuk Pemerintah Kecamatan).

![Dashboard Admin Unit](./images/11-dashboard-admin-unit.png)
*Gambar 11: Dashboard Admin Unit (`/admin-unit`) dengan grafik ringkasan, antrean per status, dan tombol aksi disposisi.*

Menu sidebar Admin Unit meliputi: **Dashboard**, **Semua Tiket**, **Belum Dikerjakan**, **Sedang Dikerjakan**, **Masuk Anggaran**, **Konfirmasi Warga**, **Perlu Diperiksa**, **Sudah Selesai**, dan **Ditolak**.

Empat tindakan verifikasi & disposisi pada tiket berstatus **Belum Dikerjakan** (`SUBMITTED`):
1. **Tugaskan Petugas (Jalur 1 - Operasional)**: Pilih petugas lapangan di unit Anda dan tambahkan catatan penugasan. Status berubah menjadi **Ditugaskan** (`ASSIGNED`) dan jam SLA mulai berjalan.
2. **Masuk Anggaran (Jalur 2 - Terjadwal APBD)**: Masukkan nomor/referensi anggaran, tahun anggaran, perkiraan nilai/keterangan, serta target waktu pelaksanaan. Setelah berstatus **Masuk Anggaran** (`SCHEDULED_APBD`), Admin Unit dapat menambahkan **Milestone APBD** dan menekan **Mulai Pengerjaan** ketika dana siap dieksekusi oleh petugas lapangan.
3. **Alihkan Dinas (`Reroute`)**: Apabila laporan salah sasaran kewenangan, pilih unit kerja tujuan yang tepat beserta alasan pengalihan.
4. **Tolak Laporan (`Reject`)**: Digunakan hanya untuk laporan fiktif, di luar kewenangan pemerintah daerah, atau tidak valid, dengan wajib mencantumkan alasan resmi yang transparan bagi warga.

**Mengganti Petugas Lapangan (`Ganti Petugas`)**: Pada tiket yang sedang ditugaskan atau dikerjakan, Admin Unit dapat mengganti petugas penanggung jawab. Saat perubahan disimpan, modal menutup otomatis sehingga notifikasi keberhasilan terlihat jelas.

### 6.2 Dashboard Petugas Lapangan (`/petugas`)

Masuk menggunakan akun Petugas Lapangan (misal `petugas.dpupr@pastara.id` atau `petugas.kec.majenang@pastara.id`). Menu sidebar terdiri dari **Dashboard**, **Tugas Aktif**, **Dikerjakan Ulang**, dan **Semua Tiket**.

Untuk menangani laporan, buka menu **Tugas Aktif** atau **Dikerjakan Ulang**, lalu klik tombol **Kerjakan** pada baris tiket. Sistem membuka **Modal Penanganan Tugas** yang dilengkapi tombol **Buka Google Maps** (navigasi langsung ke koordinat laporan) dan **2 Tab terpisah**:

![Modal Penanganan Tugas 2 Tab Petugas Lapangan](./images/12-dashboard-petugas.png)
*Gambar 12: Modal Penanganan Tugas 2 Tab pada Dashboard Petugas (`/petugas`) yang memisahkan Update Progres dan Kirim Bukti ke Warga.*

1. **Tab 1: Update Progres**
   - Digunakan selama pekerjaan masih berlangsung di lapangan.
   - Tulis **Catatan Progres Lapangan** (minimal 10 karakter; penghitung karakter real-time ditampilkan di kanan atas kotak teks).
   - *(Opsional)* Unggah hingga 3 **Foto Progres Baru** (`JPG`/`PNG`/`WebP`, maks. 5 MB).
   - Klik **Simpan Catatan Progres**. Foto yang berhasil tersimpan langsung muncul pada bagian **Foto Progres Tersimpan** di dalam modal disertai banner konfirmasi sukses, tanpa menutup modal secara tiba-tiba.
2. **Tab 2: Selesaikan & Kirim Bukti ke Warga**
   - Digunakan setelah perbaikan fisik tuntas di lapangan.
   - Unggah **1-3 Foto Hasil Perbaikan** (diambil dari galeri atau kamera perangkat).
   - Tulis **Keterangan Hasil Perbaikan** minimal 20 karakter (dilengkapi indikator syarat real-time untuk jumlah foto dan panjang karakter tepat di atas tombol kirim).
   - *(Opsional)* Ambil koordinat GPS lokasi penyelesaian untuk verifikasi jarak geotag.
   - Klik **Kirim Bukti ke Warga**. Jika valid, modal menutup otomatis, notifikasi sukses tampil, dan status tiket berpindah ke **Konfirmasi Warga (Escrow 72 Jam)**.

---

## BAB 7: Panduan Pengawasan & Administrasi Sistem (Inspektorat & Super Admin)

### 7.1 Dashboard Inspektorat Daerah (`/inspektorat`)

Masuk menggunakan akun Auditor Inspektorat (`auditor.inspektorat@pastara.id`).

![Dashboard Inspektorat Daerah](./images/13-dashboard-inspektorat.png)
*Gambar 13: Dashboard Inspektorat Daerah (`/inspektorat`) untuk pemantauan sengketa, tiket lewat batas waktu SLA, dan keterlambatan APBD.*

Menu sidebar Inspektorat terdiri dari:
- **Dashboard**: Ikhtisar kasus sengketa aktif, tiket melewati tenggat SLA, keterlambatan milestone APBD, dan laporan sensitif (`CAT-07`).
- **Perlu Diperiksa**: Antrean tiket berstatus `DISPUTED` hasil sanggahan warga.
- **Lewat Batas Waktu**: Daftar seluruh tiket aktif yang melewati target SLA (`is_overdue`).
- **Anggaran Terlambat**: Pemantauan tiket Jalur 2 APBD yang milestone-nya melewati jadwal.
- **Semua Tiket** & **Rapor Dinas**: Tinjauan lintas unit kerja dan evaluasi performa dinas/kecamatan.

**Prosedur Sidang Sengketa (Audit 3 Foto)**:
1. Buka menu **Perlu Diperiksa** dan pilih tiket sengketa (contoh: `PST-VETO0001`).
2. Bandingkan secara berdampingan **3 bukti foto**: (a) Foto Laporan Awal Warga, (b) Foto Bukti Perbaikan Petugas, dan (c) Foto Sanggahan Warga. Perhatikan juga indikator **Peringatan Geotag** apabila koordinat foto petugas melampaui radius toleransi dari titik laporan.
3. Tulis catatan pertimbangan audit, lalu terbitkan salah satu putusan resmi:
   - **Menangkan Warga (Kerjakan Ulang / `REWORK`)**: Tugas dikembalikan ke petugas lapangan untuk diperbaiki ulang dan memengaruhi skor kepatuhan unit.
   - **Menangkan Dinas (Selesai / `RESOLVED`)**: Bukti perbaikan dinyatakan sah dan tiket ditutup secara resmi.

### 7.2 Dashboard Super Admin (`/super-admin`)

Masuk menggunakan akun Super Admin (`superadmin@pastara.id`).

![Dashboard Super Admin](./images/14-dashboard-super-admin.png)
*Gambar 14: Dashboard Super Admin (`/super-admin`) menampilkan tren laporan harian, komposisi status, distribusi kategori, dan sebaran lokasi.*

Menu sidebar Super Admin meliputi 7 modul utama:
1. **Dashboard**: Grafik tren laporan harian (Masuk vs Selesai), diagram donat komposisi status, distribusi per kategori, dan peta sebaran lokasi laporan Kabupaten Cilacap.
2. **Semua Tiket**: Pemantauan seluruh laporan lintas unit (mode baca/audit). Sesuai prinsip **Escrow Guard**, Super Admin **tidak memiliki tombol untuk menutup atau mengubah status laporan warga**.
3. **Pengguna**: Pencarian akun, filter peran, melihat detail pengguna, menambah akun baru (`ADMIN_UNIT`, `PETUGAS`, atau `INSPEKTORAT`), mengubah peran/unit kerja, menonaktifkan/mengaktifkan akun, serta **Reset Kata Sandi**. Setiap pembuatan akun baru atau reset sandi menampilkan **Modal Kredensial Sementara Sekali Tampil** (*Temporary Credential Modal*) lengkap dengan tombol salin cepat.
4. **Dinas / Unit**: Pencarian, filter level unit (`OPD`, `KECAMATAN`, `INSPEKTORAT`), melihat detail unit, menambah unit baru, mengubah nama unit, serta menonaktifkan/mengaktifkan status unit.
5. **Kategori**: Mengelola 7 kategori laporan, target jam SLA, tipe geometri (Point/Linear), unit tujuan default, dan rekomendasi Mode Rahasia.
6. **Wilayah**: Mengelola data master **24 Kecamatan** beserta pemetaan unit Pemerintah Kecamatan (untuk routing otomatis `CAT-05`) dan **284 Desa/Kelurahan** di Kabupaten Cilacap.
7. **Aktivitas Sistem**: Log audit kronologis seluruh aksi penting sistem (login, disposisi, bukti perbaikan, sanggahan, putusan Inspektorat, hingga perubahan data master).

---

## BAB 8: Pemecahan Masalah (Troubleshooting), FAQ & Glosarium

### 8.1 Pemecahan Masalah (Troubleshooting)

| Gejala / Pesan | Penyebab | Solusi |
| --- | --- | --- |
| *"Lokasi berada di luar wilayah Kabupaten Cilacap"* saat mengirim `/lapor` | Pin peta atau hasil GPS berada di luar poligon batas administratif Kabupaten Cilacap. | Geser pin peta ke dalam wilayah Kabupaten Cilacap atau pilih Kecamatan & Desa secara manual lalu klik titik lokasi di peta. |
| Tombol **Gunakan Lokasi Saya** tidak memperbarui koordinat | Izin lokasi browser diblokir atau perangkat tidak memiliki sinyal GPS aktif. | Izinkan akses lokasi (*Location*) pada pengaturan situs browser, lalu klik ulang tombol atau klik langsung titik pada peta. |
| Email ditolak saat mendaftar di `/daftar` | Alamat email sudah pernah digunakan oleh akun lain di database. | Gunakan alamat email lain atau masuk melalui halaman `/masuk` menggunakan akun yang sudah ada. |
| Tombol **Kirim Bukti ke Warga** pada Modal Petugas nonaktif | Syarat minimal belum terpenuhi (minimal 1 foto hasil perbaikan dan keterangan minimal 20 karakter). | Periksa indikator syarat berwarna hijau/oranye tepat di atas tombol, pastikan foto sudah terpilih dan keterangan >= 20 karakter. |
| Foto ditolak saat diunggah (Laporan / Progres / Profil) | Format bukan `JPG`/`PNG`/`WebP` atau ukuran file melebihi batas (5 MB laporan/bukti, 2 MB foto profil). | Kompres ukuran foto atau konversi ke format `JPG`/`PNG`/`WebP` lalu unggah kembali. |
| Lupa **Kode Rahasia (`TKN-...`)** untuk tiket rahasia | Token rahasia hanya ditampilkan satu kali saat pembuatan laporan demi keamanan dan disimpan dalam bentuk hash di server. | Login menggunakan akun Warga pembuat laporan dan pantau tiket pada menu **Laporan Saya** di `/warga`. |
| Perubahan data tidak tersimpan setelah refresh browser | Frontend masih berjalan dalam Mode Mock (`VITE_API_MODE=mock`). | Ubah `pastara-web/.env` menjadi `VITE_API_MODE=live` dan pastikan server Laravel API (`127.0.0.1:8000`) serta PostgreSQL berjalan. |

### 8.2 Pertanyaan Umum (FAQ)

- **Apakah dinas bisa menutup laporan warga tanpa persetujuan?**
  Tidak bisa. Status selesai hanya dapat tercapai bila warga menyetujui bukti perbaikan, warga tidak merespons hingga 72 jam Escrow habis (*Selesai Otomatis*), atau melalui putusan resmi Inspektorat saat terjadi sengketa.
- **Ke mana laporan fasilitas lingkungan RT/RW (`CAT-05`) diarahkan?**
  Otomatis diarahkan ke **Pemerintah Kecamatan** sesuai lokasi kecamatan laporan (24 Kecamatan Kabupaten Cilacap).
- **Di mana letak laporan yang sudah selesai di peta?**
  Dipindahkan ke halaman **Beranda** bagian **Peta Laporan yang Sudah Selesai** (`/#peta-selesai`), sementara `/peta` berfokus menampilkan laporan yang masih berjalan.

### 8.3 Glosarium

- **Escrow Konfirmasi Warga (72 Jam)**: Mekanisme penahanan status selesai selama 72 jam setelah petugas mengunggah bukti perbaikan agar warga dapat memverifikasi hasil secara langsung.
- **SLA (Service Level Agreement)**: Batas waktu standar penanganan laporan sesuai kategori (24, 48, atau 72 jam).
- **OPD**: Organisasi Perangkat Daerah (DPUPR, Dishub, DLH, Disdikbud).
- **Jalur 1 (Operasional)**: Penanganan langsung oleh petugas lapangan tanpa menunggu tahun anggaran baru.
- **Jalur 2 (Terjadwal APBD)**: Penanganan infrastruktur berskala besar yang dijadwalkan pada Anggaran Pendapatan dan Belanja Daerah lengkap dengan tahapan (*milestone*).
- **Geotag Warning**: Penanda otomatis pada sidang Inspektorat apabila lokasi foto bukti petugas berjarak melebihi toleransi radius dari titik laporan awal warga.
- **Mode Rahasia**: Fitur privasi yang menyembunyikan laporan dari peta publik dan mengunci akses pelacakan menggunakan token rahasia (`TKN-...`).
- **RBAC (Role-Based Access Control)**: Pembatasan hak akses menu, halaman, dan endpoint API secara ketat berdasarkan peran akun.
