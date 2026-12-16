# belajar-vibe-coding

Backend HTTP untuk registrasi dan autentikasi pengguna. Aplikasi memakai Bun, TypeScript, Elysia, Drizzle ORM, dan MySQL. Setelah login, klien menerima token UUID untuk membaca profil dan mengakhiri satu sesi. Satu akun bisa memiliki beberapa sesi aktif.

| Tujuan | Buka |
| --- | --- |
| Menjalankan aplikasi lokal | [Panduan mulai cepat](#mulai-cepat) |
| Menguji endpoint dari browser | [Swagger UI](http://localhost:3000/swagger) |
| Mencoba alur registrasi hingga logout | [Referensi API dan contoh PowerShell](docs/api.md) |
| Mengimpor kontrak API ke alat pengujian | [Spesifikasi OpenAPI 3.0.3](docs/openapi.yaml) |
| Memahami kode, skema, masa berlaku sesi, dan migrasi | [Arsitektur dan pengembangan](docs/arsitektur.md) |
| Menyiapkan database uji dan mengatasi galat | [Pengujian dan pemecahan masalah](docs/pengujian.md) |

## Mulai cepat

Siapkan [Bun](https://bun.sh/) dan MySQL 8.4 yang sudah berjalan. Versi yang digunakan untuk memeriksa panduan ini adalah Bun 1.4.5 dan MySQL 8.4.9. Contoh memakai PowerShell dari direktori yang berisi `package.json`. Di Windows, gunakan `bun.exe` sebagai pengganti `bun` jika PowerShell memblokir `bun.ps1`.

### 1. Pasang dependensi dan siapkan konfigurasi

```powershell
bun --version
bun install --frozen-lockfile
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
```

Di Linux atau macOS, gunakan `cp -n .env.example .env` untuk menyalin contoh tanpa menimpa konfigurasi yang sudah ada. Pastikan layanan MySQL mendengarkan pada host dan port yang sesuai. Contoh proyek memakai port `3307` agar bisa berjalan berdampingan dengan instalasi lain di port `3306`.

### 2. Siapkan database lokal

Jika database dan akun sudah tersedia, lanjutkan ke konfigurasi. Untuk instalasi baru, jalankan SQL berikut sekali di MySQL sebagai administrator lokal. Ganti kata sandi contoh terlebih dahulu. Hak akses di bawah dibatasi pada database pengembangan dan mencakup perubahan skema untuk migrasi.

```sql
CREATE DATABASE belajar_vibe_dev CHARACTER SET utf8mb4;
CREATE USER 'app_dev'@'127.0.0.1' IDENTIFIED BY 'ganti-dengan-sandi-lokal';
GRANT ALL PRIVILEGES ON belajar_vibe_dev.* TO 'app_dev'@'127.0.0.1';
```

### 3. Sesuaikan `.env`

Untuk database yang dibuat di atas, gunakan konfigurasi berikut. Samakan `DB_PASSWORD` dengan kata sandi yang dipilih pada langkah 2. Gunakan nilai milik lingkungan Anda jika database sudah tersedia.

```dotenv
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=app_dev
DB_PASSWORD=ganti-dengan-sandi-lokal
DB_NAME=belajar_vibe_dev
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true
```

| Variabel | Aturan di kode |
| --- | --- |
| `PORT` | Port HTTP. Jika variabel tidak ada, aplikasi memakai `3000`. |
| `DB_HOST` | Wajib diisi dengan nama host atau alamat MySQL. |
| `DB_PORT` | Wajib diisi dan harus dapat dikonversi menjadi bilangan bulat. |
| `DB_USER` | Nama akun MySQL, wajib diisi. |
| `DB_PASSWORD` | Kata sandi MySQL, wajib diisi dan tidak boleh kosong. |
| `DB_NAME` | Nama database yang sudah dibuat, wajib diisi. |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | Opsional. Hanya teks persis `true` yang mengaktifkannya. Jika tidak diatur, nilainya `false`. |

Gunakan `true` hanya untuk MySQL lokal tepercaya tanpa TLS. Opsi ini berlaku pada pool aplikasi dan `db:check`. Drizzle Kit menerima lima parameter koneksi dasar tanpa opsi tersebut. Lihat [pemecahan masalah koneksi](docs/pengujian.md#pemecahan-masalah) jika migrasi gagal.

`.env` dan `.env.test` diabaikan Git. Simpan hanya contoh tanpa rahasia di `.env.example`. Periksa juga variabel `DB_*` yang sudah diatur di terminal karena dapat mengubah target koneksi.

### 4. Periksa koneksi, terapkan migrasi, lalu jalankan server

```powershell
bun run db:check
bun run db:migrate
bun run dev
```

Lanjutkan ke setiap perintah setelah langkah sebelumnya berhasil. `db:check` menampilkan `Koneksi database OK` jika kueri berhasil. `db:migrate` menerapkan migrasi yang tersedia di [drizzle/](drizzle/). Instalasi awal cukup memakai migrasi tersebut. `dev` memulai server dengan pemuatan ulang otomatis. Tekan `Ctrl+C` untuk menghentikannya.

### 5. Verifikasi dari terminal kedua

```powershell
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3000/health/db
```

Hasil yang diharapkan adalah `status = ok` dengan `uptime` dalam detik, lalu `database = reachable`. Sesuaikan URL jika `PORT` berubah. Pemeriksaan database hanya menjalankan `SELECT 1`. Untuk memastikan tabel dan autentikasi bekerja, [coba satu siklus login](docs/api.md#contoh-alur-di-powershell).

## Swagger UI

Setelah server berjalan, buka [Swagger UI](http://localhost:3000/swagger). Sesuaikan port dengan `PORT`. Halaman ini memakai aset lokal dan membaca [OpenAPI JSON](http://localhost:3000/swagger/json) dari [docs/openapi.yaml](docs/openapi.yaml). Tombol **Execute** mengirim permintaan sungguhan ke server yang sedang dibuka. Gunakan akun uji.

1. Buka `GET /health`, pilih **Try it out**, lalu **Execute** untuk memeriksa koneksi.
2. Jalankan `POST /api/user` dengan email yang belum terdaftar. Login melalui `POST /api/users/login` memakai email dan kata sandi yang sama.
3. Salin nilai `data` dari respons login. Klik **Authorize**, masukkan UUID saja tanpa tanda kutip atau awalan `Bearer`, lalu klik **Authorize** dan **Close**.
4. Coba `GET /api/users/current`. Untuk mencabut sesi, jalankan `DELETE /api/users/logout`. Setelah itu, klik **Authorize** dan **Logout** untuk membersihkan token dari Swagger UI.

Halaman dan spesifikasi dapat dibuka tanpa login. Endpoint privat tetap memerlukan token. Swagger UI tidak menyimpan otorisasi setelah halaman dimuat ulang.

## Endpoint

| Metode | Path | Otorisasi | Fungsi |
| --- | --- | --- | --- |
| GET | `/health` | Publik | Status proses dan waktu aktif |
| GET | `/health/db` | Publik | Ketersediaan koneksi MySQL |
| POST | `/api/user` | Publik | Membuat akun |
| POST | `/api/users/login` | Publik | Membuat sesi dan mengembalikan token |
| GET | `/api/users/current` | Bearer | Membaca profil pemilik sesi |
| DELETE | `/api/users/logout` | Bearer | Menghapus sesi yang dipakai |

Registrasi menggunakan `/api/user` dalam bentuk tunggal. Tiga operasi akun lainnya memakai awalan `/api/users/`. Token berlaku selama 30 hari sejak login tanpa perpanjangan otomatis.

## Perintah proyek

Semua skrip terdaftar di [package.json](package.json). Jalankan dari root repositori.

| Perintah | Kegunaan |
| --- | --- |
| `bun run dev` | Menjalankan `src/index.ts` dalam mode pantau. |
| `bun run start` | Menjalankan server tanpa pemuatan ulang otomatis. |
| `bun run typecheck` | Memeriksa tipe kode aplikasi, tes, dan konfigurasi Drizzle tanpa menghasilkan JavaScript. |
| `bun run db:check` | Menjalankan `SELECT 1 AS ok` lalu menutup pool. |
| `bun run db:generate` | Menghasilkan migrasi dari perubahan skema. |
| `bun run db:migrate` | Menjalankan migrasi tertunda pada database target. |
| `bun run test` | Memanggil `bun test`. [Siapkan database uji terpisah](docs/pengujian.md) sebelum menjalankannya. |

**Penting untuk pengujian.** Tes menulis dan menghapus data MySQL. Setiap login yang valid juga menghapus sesi kedaluwarsa seluruh pengguna pada database target. Gunakan [perintah dengan `.env.test`](docs/pengujian.md#menjalankan-tes) agar data pengembangan tetap terpisah.

## Cakupan proyek

Repositori ini menyediakan API dan pengujian integrasi. Belum ada aplikasi klien untuk pengguna akhir, refresh token, logout semua perangkat, atau konfigurasi deployment. Sebelum memakai data nyata, tinjau [batasan implementasi](docs/arsitektur.md#batasan-implementasi) termasuk penyimpanan token dan isi respons validasi.
