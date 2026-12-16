# Pengujian dan pemecahan masalah

[README](../README.md) · [Referensi API](api.md) · [Arsitektur](arsitektur.md)

## Menyiapkan database uji

**Gunakan database khusus pengujian.** [Tes autentikasi](../tests/auth.test.ts) memakai MySQL sungguhan. Tes menambah akun dan sesi, mengubah waktu pembuatan sesi, lalu menghapus data uji. Selain itu, kode login membersihkan semua sesi kedaluwarsa pada database yang terhubung. Tidak ada pemeriksaan otomatis di suite yang menolak target produksi.

Jalankan SQL berikut satu kali dengan akun administrator MySQL lokal. Ganti kata sandi contoh dan gunakan akun yang hanya memiliki akses ke database uji.

```sql
CREATE DATABASE belajar_vibe_test CHARACTER SET utf8mb4;
CREATE USER 'app_test'@'127.0.0.1' IDENTIFIED BY 'ganti-dengan-sandi-uji';
GRANT ALL PRIVILEGES ON belajar_vibe_test.* TO 'app_test'@'127.0.0.1';
```

Buat `.env.test` di root repositori. Sesuaikan port dan kata sandi dengan MySQL lokal.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=app_test
DB_PASSWORD=ganti-dengan-sandi-uji
DB_NAME=belajar_vibe_test
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true
```

Gunakan pengaturan pengambilan kunci publik tersebut hanya pada MySQL lokal tepercaya tanpa TLS. Jangan simpan kredensial uji di Git.

## Menjalankan tes

Jalankan pemeriksaan tipe serta periksa tujuan koneksi sebelum migrasi atau tes. Perintah kedua menampilkan host, port, nama database, dan pengguna tanpa kata sandi. Di PowerShell yang memblokir `bun.ps1`, gunakan `bun.exe` untuk semua perintah Bun.

```powershell
bun run typecheck
bun --env-file=.env.test -e 'console.log(process.env.DB_HOST, process.env.DB_PORT, process.env.DB_NAME, process.env.DB_USER)'
```

Untuk contoh di atas, hasilnya harus `127.0.0.1 3307 belajar_vibe_test app_test`. Jika berbeda, periksa `.env.test` dan variabel lingkungan terminal sebelum melanjutkan. Setelah target uji terkonfirmasi, jalankan setiap perintah berikut secara berurutan. Hentikan jika ada yang gagal.

```powershell
bun --env-file=.env.test run db:check
bun --env-file=.env.test run db:migrate
bun --env-file=.env.test test
```

Tidak perlu menjalankan server HTTP terpisah. Untuk menjalankan hanya berkas autentikasi, gunakan `bun --env-file=.env.test test tests/auth.test.ts`. Suite lengkap terdiri dari tujuh tes autentikasi dan dua tes Swagger. Hasil yang diharapkan adalah `9 pass` dan `0 fail`.

Untuk menguji Swagger UI dan kecocokan rute OpenAPI tanpa kueri database, jalankan `bun test tests/swagger.test.ts`. Konfigurasi koneksi tetap harus tersedia saat modul aplikasi dimuat.

## Cakupan otomatis

Dalam suite autentikasi, dua tes melakukan permintaan HTTP dalam proses lewat `app.handle`. Lima lainnya memanggil layanan secara langsung. Berkas autentikasi memakai persiapan data bersama melalui `beforeAll` sehingga tes validasi juga memerlukan database yang siap.

| Lapisan | Skenario | Hasil yang diperiksa |
| --- | --- | --- |
| Rute registrasi | Nama lebih dari 255 karakter | 422 |
| Rute registrasi | Email lebih dari 255 karakter | 422 |
| Layanan | Registrasi ulang dengan email sama | `email_taken` |
| Layanan | Login dengan kata sandi salah | `invalid_credentials` |
| Layanan | Login, baca profil, logout, baca profil lagi | Email cocok, logout sukses, lalu `unauthorized` |
| Layanan | Waktu pembuatan sesi dimundurkan 31 hari | Profil dan logout menghasilkan `unauthorized` |
| Layanan | Login akun dengan hash bcrypt lama | Login berhasil |

`beforeAll` membuat pengguna dengan email acak sekali per suite. `afterAll` mencari akun uji berdasarkan dua alamat email acak, menghapus sesi terkait sebelum akun, lalu menutup pool. Tidak ada reset database per skenario. Proses yang terhenti paksa bisa meninggalkan data uji.

## Pemeriksaan manual

Bagian ini melengkapi tes otomatis. Jalankan server pada database uji dengan `bun --env-file=.env.test run start`, lalu gunakan [contoh PowerShell](api.md#contoh-alur-di-powershell) atau [Swagger UI](http://localhost:3000/swagger). Sesuaikan port bila sudah dipakai server lain.

| Skenario | Hasil yang diharapkan |
| --- | --- |
| Akses kedua rute health saat MySQL aktif | Keduanya 200 dan `/health/db` menampilkan `reachable`. |
| Jalankan proses uji dengan port database yang tidak melayani MySQL | `/health` tetap 200 dan `/health/db` menghasilkan 503. |
| Kirim JSON rusak dengan `Content-Type: application/json` ke registrasi | 422 dengan `{"error":"Body tidak valid"}`. |
| Kirim email tidak valid atau password kosong ke login | 422 akibat validasi skema. |
| Daftarkan email yang sama dua kali | 201 lalu 409. |
| Login memakai email yang belum terdaftar | 401 dengan pesan yang sama seperti kata sandi salah. |
| Baca profil tanpa header atau gunakan skema `Basic` | 401 dengan `{"error":"Unauthorize"}`. |
| Login dua kali, logout dengan token pertama, lalu periksa kedua token | Token pertama ditolak dengan 401. Token kedua masih mendapat profil dengan 200. |
| Logout dua kali dengan token yang sama | 200 lalu 401. |

## Pemecahan masalah

| Gejala | Pemeriksaan dan tindakan |
| --- | --- |
| PowerShell memblokir `bun.ps1` atau versi Bun berbeda | Jalankan `Get-Command bun -All` dan `bun.exe --version`. Jika tersedia, gunakan `bun.exe run dev` dan `bun.exe run typecheck`. |
| `... belum diatur` | Pastikan terminal berada di root proyek. Isi semua variabel koneksi wajib di berkas lingkungan yang dipakai. |
| `DB_PORT harus berupa angka.` | Isi angka port MySQL tanpa host, protokol, atau tanda titik dua. |
| `ECONNREFUSED` atau `/health/db` mengembalikan 503 | Periksa layanan MySQL, host, dan port. Jalankan `bun run db:check` dengan konfigurasi yang sama seperti server. |
| `Access denied` atau `Unknown database` | Cocokkan akun, kata sandi, host yang diizinkan, nama database, dan hak akses. Migrasi membutuhkan database yang sudah dibuat. |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` | Untuk koneksi aplikasi ke MySQL lokal tepercaya tanpa TLS, cek `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true`. Drizzle Kit hanya menerima `dbConfig`. Jika hanya migrasi yang gagal, periksa metode autentikasi dan konfigurasi koneksi migrator secara terpisah. |
| `db:check` berhasil tetapi operasi akun menghasilkan 500 | Pastikan database target sudah dimigrasikan dan akun memiliki izin atas `user` dan `session`. Pemeriksaan koneksi tidak membaca kedua tabel itu. Periksa kode galat pada log rute. |
| `EADDRINUSE` | Gunakan `PORT` HTTP yang kosong, mulai ulang server, dan sesuaikan URL klien. |
| Profil atau logout menghasilkan 401 | Gunakan nilai `data` dari login terbaru yang masih aktif. Periksa pemisah setelah `Bearer`, usia sesi, dan apakah token sudah dipakai untuk logout. |
| 404 saat registrasi | Gunakan `POST /api/user`. Bentuk jamak hanya dipakai untuk login, profil, dan logout. |

Jika perlu membagikan hasil pemeriksaan, cukup sertakan metode, path, status HTTP, kode galat, dan versi alat. Hapus kredensial, token, dan input sensitif dari log terlebih dahulu.
