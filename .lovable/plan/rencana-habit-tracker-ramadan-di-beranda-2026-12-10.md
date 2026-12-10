# Rencana: Habit Tracker Ramadan di Beranda

## Hasil yang dituju
Habit Tracker tampil di area yang dilingkari pada Beranda, tepat sebelum bagian **Event terbaru**. Banner admin dan daftar event tetap berfungsi; tracker tidak menghapus atau menggantikan keduanya. Pengalaman utama dibuat ringkas untuk ponsel dan mengikuti pilihan bahasa situs.

## Alur peserta
1. Pengunjung melihat ajakan memulai. Jika belum masuk, tombol memakai alur daftar/masuk yang sudah ada dan kembali ke Habit Tracker setelah berhasil.
2. Peserta memilih **1–3 tujuan** dari Al-Qur’an, shalat, puasa, dan sedekah. Pilihan tersimpan untuk perjalanan akun dan menjadi dasar checklist.
3. Perjalanan berjalan selama **90 hari** dalam fase **Rajab: menanam**, **Sya’ban: menyirami**, dan **Ramadhan: memanen**. Semua peserta memakai jadwal kampanye yang sama.
4. Setiap hari, peserta membuka checklist sesuai tujuan yang dipilih, menandai amalan, dan menyimpan progres. Tombol **Hari ini udzur** menyimpan status khusus yang tidak dihitung sebagai gagal dan tidak memutus konsistensi.
5. Progres tersimpan dan dapat dibuka kembali. Hari tanpa isian tetap terlihat sebagai belum diisi, bukan sebagai kegagalan.
6. Sistem menyusun rekap otomatis tiap pekan, hanya membandingkan peserta dengan progresnya sendiri pada pekan sebelumnya. Hasilnya memakai tiga keadaan dari alur Anda: **naik—diapresiasi**, **tetap—dijaga**, atau **turun—disemangati**.
7. Setelah hari ke-90/fase Ramadhan berakhir, peserta melihat ringkasan perjalanan 90 hari.

## Tahapan pengerjaan
1. Tetapkan isi checklist untuk empat tujuan dan aturan tanggal bersama; jangan mengarang rincian amalan yang belum Anda tentukan.
2. Siapkan penyimpanan kampanye, pilihan tujuan, progres harian, dan status udzur di Supabase.
3. Pasang aturan akses per peserta serta validasi server agar pilihan tujuan hanya 1–3 dan satu tanggal tidak membuat progres ganda.
4. Bangun kartu/area Habit Tracker di Beranda, alur mulai, checklist harian, status simpan, rekap mingguan, dan ringkasan akhir dengan tampilan mobile-first.
5. Uji seluruh alur dari belum masuk sampai ringkasan akhir, termasuk pergantian hari, tanggal fase, data kosong, gangguan jaringan, akses akun lain, dan tampilan bahasa Indonesia/Inggris.

## Keamanan dan data
- Progres, tujuan, serta catatan harian hanya dapat dibaca dan diubah pemilik akun. Pengunjung yang belum masuk hanya melihat ajakan memulai, bukan data peserta.
- Hak Admin untuk mengatur jadwal kampanye menggunakan `user_roles`; Staff, Cashier, dan User tidak memperoleh akses administratif tambahan.
- Tabel baru dibuat melalui migrasi Supabase dengan urutan eksplisit `CREATE TABLE`, `GRANT`, aktifkan RLS, lalu kebijakan. Tidak ada akses publik ke data pribadi.
- Rekap dihitung dari progres milik peserta sendiri; fitur ini tidak menambah poin, peringkat, atau publikasi progres.

## Pemeriksaan sebelum selesai
- Pilihan 0 atau lebih dari 3 tujuan ditolak; 1, 2, dan 3 tujuan diterima.
- Checklist hanya memuat tujuan peserta; perubahan status dan penyimpanan terbaca kembali setelah halaman dibuka ulang.
- Hari udzur tidak menjadi gagal, tidak memutus konsistensi, dan tidak mengurangi rekap.
- Rekap pekanan memakai data pekan peserta yang sama; status naik/tetap/turun sesuai nilai yang diuji.
- Kampanye memiliki tepat 90 hari tanpa tanggal kosong/tumpang tindih; ringkasan akhir muncul setelah periode selesai.
- Akun lain tidak dapat membaca atau mengubah tujuan maupun progres peserta.
- Tes utilitas, pemeriksaan aplikasi, dan uji tampilan Beranda di ponsel/desktop lulus.

## Keputusan yang menunggu Anda
- **Tanggal kampanye:** rencana sementara memakai jadwal bersama yang diatur Admin setiap tahun, supaya mengikuti tanggal Hijriah resmi yang dipakai. Anda juga ditanya apakah jadwal sebaiknya dihitung otomatis dari kalender Hijriah.
- **Checklist rinci:** belum ditetapkan. Anda ditanya apakah sudah ada daftar amalan per tujuan untuk dipakai, atau perlu rancangan awal.
