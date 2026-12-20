# Menyambungkan website ke Supabase (urutan wajib)

Kode website sudah tersambung ke Supabase. Yang perlu kamu lakukan hanya menyiapkan database.

## 1. Jalankan SQL (Supabase > SQL Editor > New query)
Jalankan tiga file ini **berurutan**. Salin isinya, tempel, klik **Run**.
1. `SUPABASE_SCHEMA.sql` (lewati kalau sudah pernah dijalankan)
2. `SUPABASE_UPDATE.sql`
3. `SUPABASE_SEED.sql` (produk, kelas, dan artikel awal; cukup sekali)

## 2. Buat akun admin
1. Supabase > **Authentication > Users > Add user > Create new user**.
2. Isi email `fazilbisnis@gmail.com` dan kata sandi pilihanmu. **Centang "Auto Confirm User".**
3. Kembali ke SQL Editor, jalankan lagi bagian nomor 5 di `SUPABASE_UPDATE.sql` (atau seluruh filenya) supaya akun itu terdaftar sebagai admin.

## 3. Pengaturan Authentication
- **Authentication > URL Configuration**: isi *Site URL* dengan alamat websitemu di Vercel (misalnya `https://namamu.vercel.app`).
- **Authentication > Sign In / Providers > Email**: kalau "Confirm email" menyala, pelanggan yang daftar harus klik link konfirmasi di email dulu. Matikan kalau mau lebih praktis.

## 4. Upload ke Vercel
Upload **isi** folder `totok-punggung-website` (bukan foldernya) ke repo GitHub, atau jalankan `vercel --prod` di dalam folder itu.
Jangan upload file `.env` atau kunci `service_role`. Yang ada di `assets/supabase-config.js` hanya kunci publik (anon/publishable), aman.

## 5. Cek hasilnya
1. Buka `/admin.html`, masuk dengan email admin.
2. Tambah satu terapis (status Terverifikasi), lalu buka website di **jendela penyamaran/HP lain**. Terapisnya harus muncul di Mitra.
3. Dari jendela penyamaran, kirim pendaftaran calon terapis. Di panel admin, pendaftaran itu muncul dengan status "Pengajuan diterima". Klik **Verifikasi** untuk menayangkannya.
4. Kirim pesan dari "Hubungi kami" dan buat satu pesanan. Keduanya muncul di panel admin.
5. Ubah diskon dan biaya mitra di Pengaturan, lalu refresh halaman Mitra.

## Catatan keamanan
- Akses data dijaga oleh aturan RLS di database, bukan oleh tampilan website. Pengunjung biasa hanya bisa membaca data yang tayang dan mengirim formulir.
- Menambah/menghapus admin dilakukan lewat Supabase (tabel `admin_users`), tidak dari website.
- Formulir publik (pendaftaran, pesan, pesanan) bisa dikirimi spam. Kalau itu terjadi, tambahkan CAPTCHA atau batasi lewat Supabase.
