# Jadwal Jaga Ikutan IPD FKUI–RSCM

[Buka jadwal](https://gilbertlazarus61.github.io/jadwal-jaga-ipd-rscm/) · [Jalankan pembaruan](https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm/actions/workflows/jadwal.yml) · [Rekap Dika](https://docs.google.com/spreadsheets/d/1G0PU1abu2qhmv1uKy1GxeokDfMCoDpLZ7zl-8lkm3M8/edit?gid=1464291927)

Ketik panggilan di **Saya**, misalnya Gil. Pilih angkatan bila ada nama sama. Kolom **Nama di Pesan** mengikuti panggilan saat identitas berubah dan bisa diedit bebas. Nama pengirim tidak mengubah pilihan shift. Pilihan tersimpan di browser. Hijau tua menandai shift pribadi, kuning menandai hasil pencarian, dan kartu lebih gelap berarti shift sudah berakhir menurut WIB.

Penomoran di website mengikuti lokasi. IGD 7 · R adalah Resus (kolom D Tahap 1 dan Q pada rekap), sedangkan IGD 8 · B adalah Boarding (kolom E Tahap 1 dan R pada rekap). COW yang sama muncul di kedua kolom untuk setiap shift. Tautan rekap dan COW disembunyikan di footer, keduanya tetap digunakan saat sinkronisasi.

 Titik pada tanggal menandai jadwal pribadi. WA membuka draf dengan sapaan dan lokasi sesuai shift. Periksa draf sebelum mengirim. Nomor ganda atau tidak valid tidak diberi tombol WA. Website dan isi GitHub bersifat publik.

## Pembaruan

- Jadwal diperiksa setiap hari pukul 00.03 dan 18.03 WIB. Kontak diperiksa setiap Minggu pukul 09.04 WIB. Waktu mulai aktual bergantung pada antrean GitHub.
- Untuk menjalankan sekarang buka **Actions → Jadwal IPD → Run workflow**, pilih main dan mode jadwal, kontak, semua, atau deploy. Mode deploy menerbitkan data tersimpan tanpa mengunduh ulang.
- Untuk mengganti sumber buka [sources.json](sources.json), klik pensil dan ganti url lengkap termasuk **gid tab** dan nama tab di **tab**. Pertahankan urutan sumber dan kolom. Commit ke main kemudian jalankan mode semua. Tautan di bawah halaman memakai konfigurasi yang sama.
- Di **Admin → Link Sheet**, tempel URL tab, terapkan dan pilih **Save changes**. GitHub menghitung ulang tanggal setiap sinkronisasi. Buka kembali **Link Sheet** untuk melihat rentang dan jumlah hari tiap sumber. Pertahankan posisi kolom, baris tanggal Ikutan, dan penanda shift.
- Mode otomatis memakai rentang Sheet terbaru beserta sumber yang bertumpang tindih dengannya. Sebelum ada sumber baru, kalender memakai periode awal 4 Januari–3 Maret 2027 atau periode otomatis terakhir. Arsip dipertahankan sejak 20 November 2026.
- Jika sumber belum lengkap, isikan batas inklusif melalui **Tentukan periode TOD secara manual**. Hanya tanggal dalam rentang itu yang diperbarui. Hilangkan centang untuk kembali ke otomatis. Baris tanpa tanggal yang bisa dikenali tidak dipasangkan menurut urutan.
- Gunakan tanggal ISO atau tanggal lengkap Indonesia. Angka ambigu mengikuti hari/bulan kecuali kolom menunjukkan bulan/hari. Tahun yang hilang diasumsikan paling dekat dengan tanggal sebelumnya atau acuan TOD. Periksa kembali hasil bila format bercampur.
- Shift mengikuti sumber. Hari yang belum memiliki jadwal memakai satu shift Senin–Jumat dan dua shift Sabtu–Minggu. Jika sumber belum diisi, Ikutan menampilkan “Tidak ada” dan pos senior menampilkan “Belum ada data”. Koreksi admin tetap diprioritaskan. Kalau unduhan sementara gagal, data sebelumnya dipertahankan dan admin menerima peringatan.
- Google Sheets harus dapat dibaca runner tanpa login. Bila pengunduhan atau validasi gagal, lihat log Actions. Situs tetap memakai versi terakhir yang berhasil diterbitkan.

## Tukaran

Ubah sel senior D–R pada tab **Jadwal Jaga** di rekap Dika sesuai tanggal dan shift. Gunakan format dua baris seperti sel lain, nama lengkap sesuai direktori dan akhiri dengan (tukar dgn Nama) atau (ganti Nama). Untuk pertukaran dua arah perbarui kedua sel. Jalankan mode jadwal. Sinkronisasi membaca Sheets dan menulis data.json ke GitHub. Tidak ada penulisan otomatis ke Sheets atau Claude. Tab Rekap Dika tidak disentuh.

Catatan tukar dan ganti, sel senior yang berbeda dari sumber saat impor awal, serta revisi senior di rekap Dika diprioritaskan. Untuk melepas koreksi manual, kosongkan sel rekap saat sumber resmi telah terisi benar, lalu jalankan sinkronisasi. Junior mengikuti matriks angkatan. Pengumuman harian memakai waktu perubahan terdeteksi di WIB, hanya untuk revisi senior dengan catatan. Riwayat perubahan terakhir juga mencakup perubahan resmi dan junior. Perubahan di antara dua pengambilan hanya terlihat sebagai selisih terakhir.

## Pengembangan

Node.js 22 tanpa dependensi tambahan. Jalankan `node sync.mjs semua` untuk membaca sumber langsung dan memperbarui data lokal. Sajikan direktori lewat server HTTP. Berkas publik yang dikirim ke Pages dibatasi ke index.html, style.css, app.js, admin.js, sources.json, data.json dan salinan lengkap di admin/data.json. Gunakan cabang main untuk publikasi.

## Panel admin

Buka [admin](https://gilbertlazarus61.github.io/jadwal-jaga-ipd-rscm/admin/). Klik baris petugas, pilih nama dari direktori, lalu periksa tautan WhatsApp. Untuk ikutan dengan beberapa orang, pilih petugas lama atau tambah petugas. Koreksi manual dipertahankan saat sinkronisasi hingga Anda mencentang **Kembali ke sumber** dan mengajukan ulang.

Tombol **Link Sheet** menampilkan tujuh sumber. Salin URL dari tab yang benar beserta gid. Gunakan format kolom yang sama. Kosongkan URL bila belum tersedia. IMET memakai tanggal kolom B, hari dan shift C, serta IMET 1 dan 2 di D dan E. Jangan menyertakan token, PIN, data pasien, atau tautan rahasia.

**Terapkan** langsung menampilkan nama dan WhatsApp baru di tab admin. Ulangi untuk pos lain. Edit berulang pada pos yang sama digabung. Panel kanan bawah menyediakan **Tinjau**, **Urungkan** untuk membuang draf pos terakhir, dan **Save changes** untuk menerbitkan semuanya sekaligus. Draf bertahan saat tab dimuat ulang. Data dari tautan baru dan **Kembali ke sumber** diambil saat menyimpan.

## Akses collaborator dan riwayat admin

Pemilik membuka [Settings → Collaborators](https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm/settings/access), memilih **Add people**, lalu mengundang akun tepercaya. Setelah menerima undangan, collaborator dapat mengubah jadwal dan tujuh tautan Sheet tanpa didaftarkan lagi di kode. Hak tulis GitHub juga mencakup kode dan workflow. Cabut akses dari menu yang sama.

Collaborator memilih **Save changes → Salin draf → Buka GitHub Actions**, kemudian **Run workflow** pada main. Tempel draf ke kolom **Draf admin** dan jalankan. Gunakan akun sendiri. Muat ulang setelah publikasi selesai.

Semua pengunjung dapat membaca **Pengumuman**. **Riwayat perubahan** hanya ditampilkan di halaman admin. URL admin dan repositori tetap publik. Catatan memuat waktu WIB, akun pemicu atau keterangan sinkronisasi, pergantian petugas, pengembalian ke sumber dan perubahan link Sheet. Riwayat dimulai dari perubahan terakhir yang tersedia sebelum fitur aktif. Perubahan langsung pada berkas dapat dilihat di riwayat commit GitHub.

Khusus pemilik yang ingin menyimpan langsung, buat [fine-grained token](https://github.com/settings/personal-access-tokens/new) dari akun gilbertlazarus61. Pilih Only select repositories dan hanya jadwal-jaga-ipd-rscm. Berikan izin Actions **Read and write** dengan masa berlaku singkat. Masukkan token di dialog Save changes dan klik **Simpan dan terbitkan**. Token hanya dikirim ke API GitHub dan tidak disimpan di penyimpanan browser. Jangan tempel token ke draf, chat atau berkas.

Tanpa token, pilih **Salin draf** dan buka [Jadwal IPD](https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm/actions/workflows/jadwal.yml). Pilih **Run workflow** di main, tempel JSON ke **Draf admin**, jalankan dan muat ulang admin setelah selesai.

GitHub memeriksa hak tulis saat workflow dijalankan. Sistem memeriksa identitas pemicu dan data awal setiap pos sebelum menerbitkan. Jika gagal, periksa status Actions dan muat ulang untuk meninjau konflik. Halaman admin dapat dilihat publik. Koreksi tersimpan di GitHub dan Google Sheets hanya dibaca. Publikasi berjalan segera melalui Actions tanpa issue. Tunggu Pages selesai agar pengunjung melihat hasilnya.

## Pengajuan dari halaman publik

Klik nama, pilih pengganti dan tekan **Ajukan Perubahan**. Masuk ke GitHub dan klik **Create issue** tanpa mengedit isi formulir. Hanya satu penggantian per pengajuan. Jangan sertakan data lain. Akun dan isi usulan terlihat publik. Jika formulir ditutup sebelum dikirim, tidak ada perubahan.

Panel menampilkan calon pengganti dan WhatsApp-nya dengan tanda Pending serta nama petugas resmi. Filter shift tetap berdasarkan jadwal resmi. Klik panel pending untuk membuka issue. Jika GitHub tidak dapat diakses, tampilan status mungkin tertunda.

Pemilik atau collaborator memeriksa [antrean](https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm/issues). Cocokkan tanggal, shift, pos, petugas lama dan pengganti pada isi JSON dengan jadwal. Untuk menyetujui, tulis komentar `/setujui ` diikuti seluruh JSON asli dalam satu baris tanpa tanda kutip tambahan. Perubahan isi setelah persetujuan memerlukan persetujuan baru. Tutup issue untuk menolak atau membatalkan sebelum sinkronisasi.

Sinkronisasi jadwal otomatis atau manual memproses pengajuan yang disetujui setelah membaca Sheet. Publikasi admin dan sinkronisasi kontak saja tidak memproses antrean. Usulan yang sudah diterapkan diabaikan lewat nomor issue dan boleh ditutup. Periksa 100 issue terbuka terbaru dan maksimal 100 komentar per usulan. Koreksi tersimpan seperti koreksi admin dan dapat dilepas dengan **Kembali ke sumber**.
