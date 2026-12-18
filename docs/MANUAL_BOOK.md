# Buku Panduan Penggunaan Aplikasi PASTARA

**Sistem Pengaduan dan Penyelesaian Layanan Publik Kabupaten Cilacap**

| Informasi | Keterangan |
|---|---|
| Nama Aplikasi | PASTARA (Layanan Pengaduan Publik Kabupaten Cilacap) |
| Tim Pengembang | Nasi Rames Kantin No 7 |
| Anggota Tim | 1. Yaafi Yumana<br>2. Afif Nur Faizin<br>3. Almas Salsabilla Fidiarti |
| Asal Instansi | Politeknik Negeri Cilacap |

Panduan ini menjelaskan cara menggunakan seluruh menu dan fitur aplikasi web **PASTARA** sesuai peran masing-masing pengguna, mulai dari pengunjung umum hingga pengelola sistem.

---

## Daftar Isi

1. [Bab 1. Pengenalan Aplikasi](#bab-1-pengenalan-aplikasi)
2. [Bab 2. Cara Mendaftar, Masuk, Akun Uji, dan Profil](#bab-2-cara-mendaftar-masuk-akun-uji-dan-profil)
3. [Bab 3. Panduan Pengunjung Umum (Tanpa Login)](#bab-3-panduan-pengunjung-umum-tanpa-login)
4. [Bab 4. Panduan Warga Pelapor](#bab-4-panduan-warga-pelapor)
5. [Bab 5. Panduan Admin Unit (Dinas / Kecamatan)](#bab-5-panduan-admin-unit-dinas--kecamatan)
6. [Bab 6. Panduan Petugas Lapangan](#bab-6-panduan-petugas-lapangan)
7. [Bab 7. Panduan Inspektorat Daerah](#bab-7-panduan-inspektorat-daerah)
8. [Bab 8. Panduan Super Admin](#bab-8-panduan-super-admin)
9. [Bab 9. Contoh Uji Coba Alur Lengkap dan Bantuan](#bab-9-contoh-uji-coba-alur-lengkap-dan-bantuan)

---

## Bab 1. Pengenalan Aplikasi

**PASTARA** adalah aplikasi pengaduan layanan publik dua arah untuk wilayah Kabupaten Cilacap. Melalui aplikasi ini, warga dapat melaporkan kerusakan fasilitas umum (seperti jalan berlubang, lampu jalan padam, sampah, saluran air, fasilitas lingkungan RT/RW, hingga masalah layanan publik) lengkap dengan titik peta dan foto lapangan.

Berbeda dengan layanan pengaduan satu arah, **dinas maupun petugas tidak dapat menutup laporan secara sepihak**. Setelah petugas mengunggah foto bukti perbaikan, laporan akan masuk ke tahap **Konfirmasi Warga** selama 72 jam. Warga pelapor memeriksa perbandingan foto sebelum dan sesudah untuk menyetujui bahwa masalah sudah beres, atau menolaknya disertai foto bukti agar diperiksa oleh Inspektorat Daerah. Jika pelapor tidak memberikan tanggapan sampai 72 jam berakhir, laporan baru ditutup otomatis.

### Jenis Pengguna Aplikasi

| Peran | Kegunaan Utama |
|---|---|
| Pengunjung Umum (Tanpa Login) | Melihat Beranda, Peta Laporan, Rapor Dinas, dan melacak perkembangan laporan memakai kode tiket. |
| Warga Pelapor | Mengirim laporan baru, mendukung laporan sekitar, memantau status, mengonfirmasi atau menolak hasil perbaikan, dan memberi penilaian. |
| Admin Unit (Dinas / Kecamatan) | Memeriksa laporan yang masuk ke unitnya, menugaskan petugas lapangan, menjadwalkan proyek ke anggaran tahun depan, mengalihkan laporan ke dinas lain, atau menolak laporan tidak valid. |
| Petugas Lapangan | Melihat daftar tugas aktif dan tugas perbaikan ulang, membuka rute lokasi di Google Maps, mencatat progres, dan mengunggah foto hasil perbaikan. |
| Inspektorat Daerah | Mengawasi laporan yang melewati batas waktu dan proyek anggaran yang terlambat, melihat Rapor Dinas, serta memeriksa sanggahan warga untuk menentukan putusan akhir. |
| Super Admin | Mengelola akun pengguna, daftar dinas/kecamatan, kategori laporan, data wilayah (kecamatan dan desa/kelurahan), serta memantau seluruh tiket dan aktivitas sistem tanpa dapat mengubah status laporan. |

---

## Bab 2. Cara Mendaftar, Masuk, Akun Uji, dan Profil

### 2.1 Mendaftar Akun Warga Baru

1. Buka aplikasi PASTARA lalu klik tombol **Masuk** di pojok kanan atas, kemudian klik **Daftar Sekarang** (atau langsung buka halaman `/daftar`).
2. Isi **Nama Lengkap**, **Alamat Email**, **Nomor Telepon** (opsional), **Kata Sandi** (minimal 8 karakter, memuat huruf dan angka), dan **Konfirmasi Kata Sandi**.
3. Klik tombol **Buat Akun Warga**. Akun baru otomatis terdaftar sebagai **Warga Pelapor** dan langsung diarahkan ke Dashboard Warga.

### 2.2 Masuk ke Aplikasi

![Tampilan Halaman Masuk](./screenshots/05-masuk.png)

1. Klik tombol **Masuk** di pojok kanan atas layar.
2. Masukkan **Alamat Email** dan **Kata Sandi** sesuai akun Anda, lalu klik **Masuk**.
3. Perhatikan bahwa alamat email harus ditulis dengan huruf kecil/besar yang persis sesuai akun terdaftar.
4. Setelah berhasil masuk, halaman otomatis terbuka sesuai peran akun masing-masing.

### 2.3 Daftar Akun Uji Coba

Untuk keperluan uji coba dan penilaian, tersedia akun bawaan untuk setiap peran. Seluruh akun berikut menggunakan kata sandi **`Pastara2027!`**:

| Peran | Alamat Email | Kata Sandi | Unit Kerja |
|---|---|---|---|
| Warga Pelapor | `warga.demo@pastara.id` | `Pastara2027!` | Masyarakat |
| Admin Dinas (DPUPR) | `admin.dpupr@pastara.id` | `Pastara2027!` | DPUPR |
| Admin Dinas (Dishub) | `admin.dishub@pastara.id` | `Pastara2027!` | Dishub |
| Admin Dinas (DLH) | `admin.dlh@pastara.id` | `Pastara2027!` | DLH |
| Admin Dinas (Disdikbud) | `admin.disdikbud@pastara.id` | `Pastara2027!` | Disdikbud |
| Admin Kecamatan Majenang | `admin.kec.majenang@pastara.id` | `Pastara2027!` | Kec. Majenang |
| Admin Kecamatan Cilacap Tengah | `admin.kec.cilacap-tengah@pastara.id` | `Pastara2027!` | Kec. Cilacap Tengah |
| Petugas Lapangan (DPUPR) | `petugas.dpupr@pastara.id` | `Pastara2027!` | DPUPR |
| Petugas Lapangan (Dishub) | `petugas.dishub@pastara.id` | `Pastara2027!` | Dishub |
| Petugas Lapangan (DLH) | `petugas.dlh@pastara.id` | `Pastara2027!` | DLH |
| Petugas Lapangan (Disdikbud) | `petugas.disdikbud@pastara.id` | `Pastara2027!` | Disdikbud |
| Satgas Kecamatan Majenang | `petugas.kec.majenang@pastara.id` | `Pastara2027!` | Kec. Majenang |
| Auditor Inspektorat | `auditor.inspektorat@pastara.id` | `Pastara2027!` | Inspektorat Daerah |
| Super Admin | `superadmin@pastara.id` | `Pastara2027!` | Pengelola Sistem |

Contoh tiket rahasia untuk dicoba pada menu **Lacak Laporan**: kode **`PST-PURW2027`** dengan token **`TKN-DEMO-2027`**.

### 2.4 Mengatur Profil, Foto Profil, dan Kata Sandi

![Tampilan Halaman Profil dan Data Pribadi](./screenshots/13-profil.png)

Pengguna yang sudah masuk dapat mengklik nama akun di pojok kanan atas untuk membuka halaman **Profil**:

- **Data Pribadi:** Ubah **Nama Lengkap** atau **Nomor HP / WhatsApp**, lalu simpan. Untuk memasang atau mengganti foto profil, klik **Unggah Foto** pada kotak profil (format JPG, PNG, atau WebP, ukuran maksimal 2 MB). Foto profil juga dapat dihapus kembali dari kotak yang sama.
- **Keamanan & Sandi:** Ganti kata sandi akun dengan memasukkan kata sandi lama dan kata sandi baru (minimal 8 karakter, memuat huruf dan angka).
- **Privasi & Hak Akses:** Menampilkan daftar hak akses peran Anda dan pratinjau penyamaran nama/nomor HP di ruang publik.
- Klik **Dashboard Saya** di menu kiri untuk kembali ke halaman kerja utama. Ikon lonceng di pojok kanan atas menampilkan pemberitahuan terbaru terkait laporan Anda.

---

## Bab 3. Panduan Pengunjung Umum (Tanpa Login)

Pengunjung dapat memantau data laporan publik Kabupaten Cilacap melalui empat menu utama di bagian atas layar tanpa harus masuk akun.

### 3.1 Beranda

![Tampilan Halaman Beranda](./screenshots/01-beranda.png)

Halaman **Beranda** menampilkan pengantar singkat aplikasi, perbandingan foto sebelum dan sesudah perbaikan, tombol **Buat Laporan**, kotak pencarian cepat **Lacak Laporan** menggunakan kode tiket, tautan pelacakan laporan rahasia dengan token, serta daftar laporan terbaru.

### 3.2 Peta Laporan

![Tampilan Halaman Peta Laporan](./screenshots/02-peta-laporan.png)

Menu **Peta Laporan** menampilkan sebaran titik laporan publik yang sedang berjalan di wilayah Kabupaten Cilacap.

1. Gunakan kotak pencarian di panel kiri untuk mencari nama jalan, desa, atau kode tiket.
2. Klik pilihan kategori (seperti *Jalan & Jembatan*, *Lampu & Lalu Lintas*, *Sampah & Pohon*, *Drainase & Banjir*, atau *Fasilitas RT/RW*) atau tombol **Filter** untuk menyaring berdasarkan kecamatan dan status.
3. Klik titik pada peta atau salah satu kartu laporan di sebelah kiri untuk melihat ringkasan, lalu klik **Lihat Detail** untuk membuka halaman rincian laporan.
4. Laporan yang dikirim dengan mode rahasia tidak ditampilkan pada peta dan daftar publik.

### 3.3 Rapor Dinas

![Tampilan Halaman Rapor Dinas](./screenshots/03-rapor-dinas.png)

Menu **Rapor Dinas** menyajikan perbandingan kinerja seluruh dinas dan kecamatan di Kabupaten Cilacap secara terbuka.

1. Pilih rentang waktu pada pilihan **Periode** di kanan atas bila ingin menyaring data berdasarkan periode tertentu.
2. Bagian atas menampilkan rata-rata skor layanan, unit dengan nilai tertinggi, dan persentase laporan yang benar-benar sudah selesai diperbaiki secara fisik (dipisahkan secara jelas dari laporan yang masih menunggu anggaran tahun depan).
3. Gunakan tombol filter **Semua**, **OPD & Inspektorat**, atau **Kecamatan** untuk membandingkan grafik dan rincian tabel tiap instansi.

### 3.4 Lacak Laporan

![Tampilan Halaman Lacak Laporan](./screenshots/04-lacak-laporan.png)

Menu **Lacak Laporan** digunakan untuk memeriksa perkembangan laporan berdasarkan kode tiket:

- **Tab Tiket Publik:** Ketik kode tiket biasa (contoh: `PST-ESCROW01`) lalu klik **Lacak Laporan** untuk melihat status dan riwayat penanganannya.
- **Tab Laporan Rahasia:** Klik tab **Laporan Rahasia**, masukkan kode tiket beserta **Token Rahasia** (contoh: `PST-PURW2027` dan token `TKN-DEMO-2027`), lalu klik **Lacak Laporan**. Pemegang token dapat melihat detail lengkap sekaligus melakukan konfirmasi jika perbaikan sudah diunggah oleh petugas.

---

## Bab 4. Panduan Warga Pelapor

Setelah masuk menggunakan akun Warga, halaman **Dashboard Warga** akan terbuka secara otomatis.

### 4.1 Dashboard Warga

![Tampilan Dashboard Warga](./screenshots/06-dashboard-warga.png)

Menu di sisi kiri Dashboard Warga terdiri dari:

1. **Dashboard:** Menampilkan ringkasan jumlah laporan (Belum Dikerjakan, Sedang Dikerjakan, Konfirmasi & Diperiksa, Sudah Selesai), grafik tren harian, komposisi status, dan peta lokasi laporan Anda.
2. **Laporan Saya:** Menampilkan daftar seluruh laporan yang Anda kirim, lengkap dengan pencarian, filter status, dan tombol **Unduh Excel**.
3. **Laporan Dipantau:** Menampilkan daftar laporan milik warga lain yang Anda dukung atau pantau.
4. **Semua Tiket:** Menampilkan gabungan laporan yang terkait dengan akun Anda.

Jika ada laporan yang sudah selesai dikerjakan petugas dan menunggu persetujuan Anda, muncul kotak pengingat berwarna kuning di bagian atas beserta tombol **Periksa Sekarang**.

### 4.2 Cara Membuat Laporan Baru

![Tampilan Formulir Buat Laporan 4 Langkah](./screenshots/07-buat-laporan.png)

Klik tombol **+ Buat Laporan** di bagian atas halaman, lalu ikuti 4 langkah berikut:

1. **Langkah 1 (Pilih Kategori):** Pilih jenis masalah yang paling sesuai dari 7 kategori yang tersedia (*Jalan & Jembatan Rusak*, *Lampu Jalan, Rambu & Lalu Lintas*, *Sampah & Pohon*, *Saluran/Drainase & Banjir Lingkungan*, *Fasilitas Lingkungan RT/RW*, *Sekolah & Pendidikan*, atau *Pungli / Maladministrasi Layanan*). Setiap kategori langsung menampilkan target waktu penanganan.
2. **Langkah 2 (Lokasi Peta):** Klik tombol lokasi GPS atau geser pin pada peta ke titik kejadian di dalam wilayah Kabupaten Cilacap. Pilihan kecamatan dan desa/kelurahan akan terisi otomatis. Jika di sekitar titik tersebut sudah ada laporan serupa yang sedang ditangani, aplikasi akan menampilkannya agar Anda bisa memilih mendukung laporan yang sudah ada tanpa membuat laporan ganda.
3. **Langkah 3 (Foto & Rincian):** Unggah 1 sampai 3 foto kondisi awal (JPG, PNG, atau WebP, ukuran maksimal 5 MB per foto). Isi judul singkat (opsional), patokan alamat, dan uraian masalah minimal 20 karakter. Nomor KTP (NIK) atau nomor HP yang tidak sengaja tertulis pada uraian akan otomatis disamarkan oleh aplikasi. Untuk kasus sensitif (seperti keamanan sekolah atau pungli), Anda dapat mengaktifkan pilihan **Laporan Rahasia**.
4. **Langkah 4 (Ringkasan):** Periksa kembali seluruh data lalu kirim laporan. Anda akan menerima **Kode Tiket**. Jika memilih Laporan Rahasia, catat atau salin **Token Rahasia** yang muncul satu kali untuk keperluan pelacakan.

### 4.3 Cara Mengonfirmasi atau Menolak Hasil Perbaikan

![Tampilan Halaman Detail Tiket dan Konfirmasi Warga](./screenshots/08-konfirmasi-warga.png)

Ketika petugas selesai mengerjakan perbaikan, status laporan berubah menjadi **Menunggu Konfirmasi Warga** dengan batas waktu 72 jam:

1. Buka laporan melalui tombol **Periksa Sekarang** di Dashboard Warga atau dari daftar laporan Anda.
2. Geser pembanding foto **Sebelum** dan **Sesudah** untuk memeriksa hasil perbaikan, baca **Catatan Tindakan Petugas**, dan lihat keterangan kesesuaian jarak lokasi foto.
3. Pada kotak **Menunggu Konfirmasi Anda** di bagian bawah:
   - Klik **Setuju, Sudah Selesai** jika perbaikan sudah sesuai. Setelah menyetujui, Anda dapat memberikan penilaian bintang untuk kecepatan penanganan dan kualitas hasil perbaikan.
   - Klik **Tolak, Belum Beres** jika hasil di lapangan belum selesai atau tidak sesuai. Isi penjelasan minimal 20 karakter dan unggah 1 sampai 3 foto kondisi aktual di lapangan. Laporan akan otomatis diteruskan ke Inspektorat Daerah untuk diperiksa.

---

## Bab 5. Panduan Admin Unit (Dinas / Kecamatan)

Admin Unit (dinas kabupaten seperti DPUPR, Dishub, DLH, Disdikbud, maupun 24 pemerintah kecamatan) mengelola laporan yang ditujukan ke instansinya melalui halaman **Kotak Masuk**.

![Tampilan Halaman Admin Unit](./screenshots/09-admin-unit.png)

### 5.1 Mengenal Menu Kotak Masuk Unit

Menu di sisi kiri mengelompokkan laporan ke dalam:

- **Ringkasan & Daftar:** `Dashboard` dan `Semua Tiket`.
- **Antrean Kerja:** `Belum Dikerjakan` (laporan baru yang menunggu tindakan), `Sedang Dikerjakan`, dan `Masuk Anggaran`.
- **Pantauan:** `Konfirmasi Warga` (sedang menunggu persetujuan pelapor) dan `Perlu Diperiksa` (sedang diperiksa Inspektorat).
- **Arsip:** `Sudah Selesai` dan `Ditolak`.

Di atas tabel tersedia kotak pencarian, pengurutan, dan tombol **Unduh Excel** untuk mengunduh rekap laporan unit. Identitas pelapor pada laporan rahasia otomatis disamarkan.

### 5.2 Cara Menindaklanjuti Laporan Masuk

Buka menu **Belum Dikerjakan**, lalu klik tombol **Kelola** pada baris laporan. Pilih salah satu dari 4 tab tindakan berikut:

1. **Tugaskan Petugas:** Untuk kerusakan yang bisa langsung ditangani. Pilih petugas lapangan dari unit Anda, tambahkan instruksi bila perlu, lalu simpan. Status berubah menjadi *Sedang Dikerjakan*.
2. **Masuk Anggaran:** Untuk perbaikan skala besar yang membutuhkan anggaran tahun depan (APBD). Isi tahun anggaran, triwulan target, nomor referensi usulan/RKA, perkiraan biaya (opsional), penjelasan untuk publik minimal 20 karakter, dan unggah berkas dokumen pendukung (PDF/JPG/PNG maksimal 5 MB). Status berubah menjadi *Masuk Anggaran*.
3. **Alihkan Dinas:** Jika laporan bukan kewenangan unit Anda. Pilih dinas atau kecamatan yang tepat dan tulis alasan pengalihan agar laporan berpindah ke kotak masuk unit tersebut.
4. **Tolak Laporan:** Jika laporan tidak valid, tidak lengkap, atau di luar kewenangan pemerintah daerah. Pilih alasan penolakan yang tersedia dan tulis penjelasan minimal 20 karakter.

### 5.3 Progres Proyek Anggaran dan Mengganti Petugas

- Pada menu **Masuk Anggaran**, klik **Kelola** untuk mencatat pembaruan progres berkala (milestone triwulanan) atau memulai pengerjaan lapangan dengan memilih petugas saat anggaran siap dijalankan.
- Pada laporan di menu **Sedang Dikerjakan**, klik **Kelola** bila perlu membuka bagian **Ganti Petugas Lapangan** untuk memindahkan tugas ke petugas lain disertai alasan.
- Admin Unit tidak memiliki tombol untuk menutup laporan secara sepihak karena setiap hasil perbaikan wajib melalui konfirmasi warga.

---

## Bab 6. Panduan Petugas Lapangan

Petugas Lapangan menerima tugas perbaikan dari Admin Unit maupun perintah perbaikan ulang dari Inspektorat.

![Tampilan Halaman Tugas Petugas Lapangan](./screenshots/10-petugas.png)

### 6.1 Daftar Tugas

Menu di sisi kiri menampilkan:
- **Dashboard:** Ringkasan dan peta sebaran titik tugas Anda.
- **Tugas Aktif:** Daftar laporan yang sedang harus dikerjakan.
- **Dikerjakan Ulang:** Daftar laporan prioritas yang diperintahkan untuk diperbaiki ulang oleh Inspektorat.
- **Semua Tiket:** Seluruh riwayat tugas Anda beserta tombol **Unduh Excel**.

### 6.2 Cara Melaporkan Progres dan Mengirim Bukti Selesai

1. Buka menu **Tugas Aktif** atau **Dikerjakan Ulang**, lalu klik tombol **Kerjakan** pada laporan yang ditangani.
2. Klik tombol **Buka Google Maps** di bagian atas jendela untuk melihat rute menuju koordinat lokasi laporan.
3. Bila pekerjaan masih dalam proses, pilih tab **Update Progres** untuk menulis catatan perkembangan (minimal 10 karakter) dan (opsional) mengunggah foto proses pengerjaan, lalu klik **Simpan Catatan Progres**. Catatan dan foto ini langsung dapat dilihat warga.
4. Bila perbaikan sudah selesai, pindah ke tab **Selesaikan & Kirim Bukti ke Warga**. Tulis catatan tindakan perbaikan (minimal 20 karakter), unggah 1 sampai 3 foto kondisi sesudah perbaikan (JPG, PNG, atau WebP maksimal 5 MB), lalu klik **Kirim Bukti ke Warga**. Aplikasi akan memeriksa kecocokan jarak lokasi foto terhadap titik laporan, lalu mengirim laporan ke tahap **Konfirmasi Warga** selama 72 jam.

---

## Bab 7. Panduan Inspektorat Daerah

Inspektorat Daerah bertugas mengawasi ketepatan waktu penanganan lintas dinas serta memeriksa laporan yang hasilnya ditolak oleh warga.

![Tampilan Halaman Pengawasan Inspektorat](./screenshots/11-inspektorat.png)

### 7.1 Menu Pengawasan

Menu di sisi kiri terdiri dari:
- **Dashboard:** Ringkasan pengawasan seluruh dinas dan kecamatan.
- **Perlu Diperiksa:** Daftar laporan yang disanggah oleh warga dan menunggu putusan Inspektorat.
- **Lewat Batas Waktu:** Daftar laporan aktif yang sudah melampaui target waktu penanganan.
- **Anggaran Terlambat:** Daftar proyek anggaran yang melewati batas waktu dokumen atau pembaruan progres.
- **Semua Tiket:** Seluruh laporan lintas dinas lengkap dengan pencarian dan tombol **Unduh Excel**.
- **Rapor Dinas:** Grafik perbandingan dan rincian nilai kinerja seluruh unit.

### 7.2 Cara Memeriksa Sanggahan Warga

1. Buka menu **Perlu Diperiksa**, lalu klik tombol **Periksa** pada laporan yang disanggah.
2. Bandingkan 3 foto yang tampil berdampingan: foto awal dari warga, foto bukti sesudah dari petugas (beserta keterangan jarak lokasi foto), dan foto bukti sanggahan dari warga bersama alasannya.
3. Isi **Catatan Putusan Pemeriksaan** (minimal 20 karakter).
4. Pilih salah satu tombol putusan:
   - **Perintahkan Kerjakan Ulang:** Pilih batas waktu kerja ulang (24, 48, atau 72 jam). Laporan kembali dikirim ke antrean prioritas petugas lapangan.
   - **Nyatakan Perbaikan Sah & Selesai:** Pilih ini jika hasil perbaikan petugas terbukti sesuai standar. Laporan ditutup secara resmi.
5. Klik **Simpan Putusan** pada jendela konfirmasi.

---

## Bab 8. Panduan Super Admin

Super Admin mengelola akun pengguna dan data referensi aplikasi tanpa dapat mengubah atau menutup status laporan warga.

![Tampilan Halaman Panel Super Admin](./screenshots/12-super-admin.png)

Menu di sisi kiri Panel Super Admin terdiri dari:

1. **Dashboard:** Ringkasan jumlah laporan, pengguna, dan unit kerja.
2. **Semua Tiket:** Melihat seluruh laporan yang masuk dan mengunduh rekap Excel. Tampilan ini hanya untuk memantau; Super Admin tidak bisa mengubah atau menutup status laporan.
3. **Aktivitas Sistem:** Melihat catatan riwayat seluruh tindakan yang terjadi di dalam aplikasi secara kronologis.
4. **Pengguna:** Cari dan saring akun berdasarkan peran atau status. Klik **+ Tambah Akun** untuk membuat akun baru, atau klik **Detail** pada baris akun untuk mengubah data/unit, mengaktifkan/menonaktifkan akun, atau mereset kata sandi. Kata sandi sementara akan tampil satu kali pada jendela khusus agar mudah disalin.
5. **Dinas / Unit:** Menambah, mengubah, atau menonaktifkan unit OPD dan kecamatan (unit yang masih memiliki laporan aktif tidak bisa dinonaktifkan sebelum laporannya selesai atau dialihkan).
6. **Kategori:** Menambah kategori laporan baru atau mengatur target waktu penanganan, unit tujuan, serta rekomendasi laporan rahasia.
7. **Wilayah:** Mengelola daftar 24 kecamatan dan 50 desa/kelurahan di Kabupaten Cilacap beserta titik koordinatnya.

---

## Bab 9. Pertanyaan Sering Muncul & Solusi Masalah (FAQ)

**Tanya 1: Saya sudah memasukkan email dan kata sandi dengan benar, tetapi tetap gagal masuk. Mengapa?**
Pencocokan alamat email memperhatikan huruf besar/kecil secara tepat. Pastikan email ditulis persis seperti pada tabel Bab 2.3 (misalnya `warga.demo@pastara.id`) dan kata sandi diisi tepat **`Pastara2027!`**.

**Tanya 2: Mengapa pin lokasi pada peta ditolak saat membuat laporan baru?**
Aplikasi PASTARA melayani wilayah Kabupaten Cilacap sehingga titik di luar batas kabupaten tidak diterima. Geser pin ke lokasi yang berada di dalam Kabupaten Cilacap.

**Tanya 3: Mengapa foto gagal diunggah?**
Gunakan format **JPG**, **PNG**, atau **WebP** dengan ukuran maksimal **5 MB** per foto untuk laporan (maksimal 3 foto) atau maksimal **2 MB** untuk foto profil.

**Tanya 4: Mengapa tombol kirim catatan atau putusan tidak aktif?**
Kolom uraian masalah, alasan penolakan, catatan tindakan petugas, dan catatan putusan Inspektorat mewajibkan minimal **20 karakter** (catatan progres minimal 10 karakter).

**Tanya 5: Apakah PASTARA dapat dibuka melalui HP?**
Bisa. Seluruh tampilan halaman publik dan ruang kerja peran menyesuaikan layar ponsel pintar. Tekan tombol menu di pojok atas layar untuk membuka menu samping.

### 9.1 Lima Contoh Laporan Bawaan untuk Uji Coba

Untuk memudahkan pengujian setiap fitur utama (menggunakan akun pada Bab 2.3, kata sandi **`Pastara2027!`**), tersedia 5 tiket contoh:

| Kode Tiket | Skenario | Cara Mencoba |
|---|---|---|
| `PST-SADA2027` | Laporan masuk jadwal anggaran tahun depan (APBD) | Buka lewat **Lacak Laporan** tanpa login untuk melihat dokumen RKA dan catatan progres, atau masuk sebagai `admin.dpupr@pastara.id` lalu cek menu **Masuk Anggaran**. |
| `PST-PURW2027` | Laporan rahasia bertoken | Pastikan tiket tidak muncul di **Peta Laporan**, lalu lacak di **Lacak Laporan** pada tab **Laporan Rahasia** dengan token **`TKN-DEMO-2027`**. |
| `PST-ESCROW01` | Konfirmasi warga 72 jam | Masuk sebagai `warga.demo@pastara.id`, buka laporan ini, geser foto **Sebelum** dan **Sesudah**, lalu klik **Setuju, Sudah Selesai** dan beri penilaian. |
| `PST-VETO0001` | Sanggahan warga & pemeriksaan 3 foto | Masuk sebagai `auditor.inspektorat@pastara.id`, buka **Perlu Diperiksa**, klik **Periksa** untuk melihat perbandingan 3 foto dan peringatan jarak lokasi foto (620 m), lalu tetapkan putusan. |
| `PST-DUPL0001` | Deteksi laporan serupa di sekitar lokasi | Masuk sebagai `warga.demo@pastara.id`, buka **+ Buat Laporan**, pilih kategori **Sampah & Pohon**, dan letakkan pin di sekitar Kecamatan Jeruklegi (`-7.6350, 109.0180`). |

> Versi dokumen lengkap bergaya buku panduan akademik (mencakup sampul grafis A4, halaman Tim Penyusun, Daftar Isi otomatis, 30 tangkapan layar beranotasi panah dan kotak merah, serta Lampiran cuplikan kode) tersedia pada [MANUAL_BOOK_PASTARA.pdf](./MANUAL_BOOK_PASTARA.pdf) dan [MANUAL_BOOK_PASTARA.docx](./MANUAL_BOOK_PASTARA.docx).
