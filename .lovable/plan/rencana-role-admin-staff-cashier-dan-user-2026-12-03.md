# Rencana: Role Admin, Staff, Cashier, dan User

## Hasil yang diharapkan
- **Admin** tetap mengelola seluruh fitur website.
- **Staff** hanya dapat membuka Scan QR, Reset Password, Pembayaran, dan Penukaran.
- **Cashier** disiapkan sebagai role untuk fitur Shop Teras Dakwah yang akan dibuat nanti; tidak mendapat akses ke halaman admin lain.
- **User** tetap memakai akses seperti sekarang.

## Pekerjaan
1. Tambahkan Staff dan Cashier ke role yang sudah disimpan pada `user_roles`; jangan menyimpan role di profil. Di halaman Akun, Admin dapat menetapkan satu role utama per akun. Penetapan dilakukan secara aman, dengan perlindungan agar Admin tidak mencabut akses Admin dari dirinya sendiri atau menjadi Admin terakhir.
2. Perbarui pemeriksaan akses dan navigasi agar Admin melihat semua menu, Staff hanya melihat empat menu yang diizinkan, dan akses langsung ke halaman lain tetap ditolak. Data yang dimuat di area Admin juga disesuaikan dengan role.
3. Terapkan izin Staff di sisi server/database, bukan hanya menyembunyikan menu. Batasi scan ke proses absensi yang diperlukan; batasi Pembayaran dan Penukaran ke data serta tindakan yang diperlukan; izinkan Reset Password hanya untuk Admin dan Staff. Akses role management tetap khusus Admin.
4. Uji perpindahan role, menu dan tautan langsung, serta penolakan akses dan perubahan data yang tidak diizinkan. Pastikan perilaku Admin dan User tidak berubah.

## Rincian teknis
- Saat ini aplikasi memakai satu penanda `isAdmin` untuk seluruh `/admin`; daftar navigasi menampilkan semua fitur admin. Tabel role yang ada memakai enum `admin`, `moderator`, dan `user`; data role saat ini berisi Admin dan User. Nilai lama `moderator` dipertahankan agar kompatibilitas tidak terganggu, tetapi tidak ditawarkan sebagai role baru.
- Role baru memakai tabel `public.user_roles` yang sudah ada. Aturan RLS, fungsi database, dan pemeriksaan pada fungsi Reset Password akan diperbarui agar hak Staff tidak berubah menjadi hak Admin.
- Halaman Merchandise yang ada saat ini mengelola katalog reward poin, bukan toko jual-beli. Dengan asumsi itu, Cashier tidak mendapat akses ke halaman tersebut; akses Shop diberikan saat modul Shop dibuat.