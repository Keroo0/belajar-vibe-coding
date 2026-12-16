# Arsitektur dan pengembangan

[README](../README.md) · [Referensi API](api.md) · [Pengujian](pengujian.md)

## Alur permintaan

```mermaid
flowchart LR
    Client[Klien HTTP] --> App[Elysia]
    App --> Health[healthRoutes]
    App --> User[userRoutes]
    User --> Service[user-service]
    Service --> DB[Drizzle ORM]
    Health -->|GET /health/db| DB
    DB --> Pool[Pool mysql2]
    Pool --> MySQL[(MySQL)]
```

`GET /health` langsung membaca waktu aktif proses. Rute pengguna memvalidasi input, memanggil fungsi layanan, lalu mengubah hasil menjadi status HTTP dan JSON. Layanan mengembalikan objek dengan `ok: true` untuk keberhasilan atau `ok: false` dengan `reason` untuk kegagalan yang dikenali. Galat lain diteruskan ke handler rute.

| Lokasi | Tanggung jawab |
| --- | --- |
| [src/index.ts](../src/index.ts) | Membaca `PORT` dan membuka port HTTP melalui `app.listen`. |
| [src/app.ts](../src/app.ts) | Menyusun plugin rute dan memetakan galat `PARSE` ke HTTP 422. Tes dapat mengimpor `app` tanpa membuka port. |
| [src/routes/swagger.ts](../src/routes/swagger.ts) | Menyajikan Swagger UI, aset lokal, dan OpenAPI di `/swagger/json`. |
| [src/routes/health.ts](../src/routes/health.ts) | Menangani status proses dan kueri pemeriksaan database. |
| [src/routes/user-route.ts](../src/routes/user-route.ts) | Menentukan skema input, membaca Bearer, serta memetakan hasil layanan ke respons HTTP. |
| [src/services/user-service.ts](../src/services/user-service.ts) | Mengelola registrasi, verifikasi kata sandi, sesi, dan kueri profil. |
| [src/db/config.ts](../src/db/config.ts) | Memeriksa konfigurasi koneksi ketika modul dimuat. |
| [src/db/client.ts](../src/db/client.ts) | Membuat pool `mysql2/promise` dan objek Drizzle bersama. |
| [src/db/check.ts](../src/db/check.ts) | Menguji koneksi dari terminal. Jika gagal, proses berakhir dengan kode 1. Pool selalu ditutup. |
| [src/db/schema.ts](../src/db/schema.ts) | Mendefinisikan tabel, kolom, indeks, dan relasi. |
| [drizzle.config.ts](../drizzle.config.ts) | Mengatur dialek MySQL, lokasi skema, direktori migrasi, dan koneksi Drizzle Kit. |
| [tests/swagger.test.ts](../tests/swagger.test.ts) | Memeriksa halaman, aset, operasi OpenAPI, dan deklarasi Bearer. |
| [tests/auth.test.ts](../tests/auth.test.ts) | Menguji validasi rute dan perilaku layanan dengan MySQL. |
| [tsconfig.json](../tsconfig.json) | Mengaktifkan `strict`, `noUncheckedIndexedAccess`, dan `noEmit` untuk aplikasi, tes, dan konfigurasi Drizzle. |

### Saat aplikasi dimulai

Konfigurasi `DB_*` yang wajib diperiksa ketika modul diimpor. Konfigurasi yang tidak lengkap dapat menghentikan proses sebelum port dibuka. Jika konfigurasi lengkap, pool baru membuka koneksi saat ada kueri. Karena itu server bisa berjalan ketika MySQL sedang mati.

Modul layanan membuat satu hash pembanding saat dimuat. Jika login menggunakan email yang tidak ditemukan, layanan tetap memanggil `Bun.password.verify` dengan hash pembanding tersebut. Kedua jenis kegagalan kredensial menghasilkan respons yang sama.

## Model data

```mermaid
erDiagram
    user ||--o{ session : memiliki
    user {
        int id PK
        varchar name
        varchar email UK
        varchar password
        timestamp created_at
    }
    session {
        int id PK
        varchar token UK
        int user_id FK
        timestamp created_at
    }
```

Semua kolom memiliki batasan `NOT NULL`. Kedua tabel memakai `id INT AUTO_INCREMENT` sebagai primary key dan `created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`. Properti TypeScript `createdAt` dipetakan ke `created_at` di MySQL.

| Tabel | Kolom khusus | Tipe dan aturan |
| --- | --- | --- |
| `user` | `name` | `VARCHAR(255)` untuk nama pengguna. |
| `user` | `email` | `VARCHAR(255)` dengan batasan unik `user_email_unique`. |
| `user` | `password` | `VARCHAR(255)` yang menyimpan hasil `Bun.password.hash`. |
| `session` | `token` | `VARCHAR(255)` dengan indeks unik `session_token_unique`. Nilai dibuat dengan `crypto.randomUUID()`. |
| `session` | `user_id` | `INT` yang merujuk ke `user.id`, diindeks oleh `session_user_id_idx`. Nama di TypeScript adalah `userId`. |

Setiap sesi terkait dengan tepat satu akun. Foreign key menggunakan `NO ACTION` saat pembaruan maupun penghapusan. Jika perlu menghapus akun uji, hapus sesi terkait lebih dahulu. Kode tidak melakukan normalisasi email secara eksplisit. Perbandingan string di MySQL mengikuti collation kolom.

## Siklus hidup sesi

1. **Registrasi.** `registerUser` membuat hash melalui `Bun.password.hash` lalu menyisipkan baris `user`. Kode MySQL `ER_DUP_ENTRY`, baik langsung maupun di `cause`, dipetakan ke `email_taken`.
2. **Login.** `loginUser` mencari akun berdasarkan email lalu memverifikasi kata sandi. Email atau kata sandi salah menghasilkan `invalid_credentials`. Hash bcrypt lama juga dicakup dalam tes kompatibilitas.
3. **Pembuatan sesi.** Sesudah kredensial diterima, layanan menghapus sesi yang lebih tua dari 30 hari dari **seluruh tabel** lalu menyimpan token baru untuk akun tersebut. Dua operasi ini berjalan sebagai kueri terpisah.
4. **Profil.** `getCurrentUser` melakukan `INNER JOIN` dari `session` ke `user` dengan filter token dan waktu sesi. Hanya ID, nama, email, dan waktu pembuatan akun yang diambil.
5. **Logout.** `logoutUser` menghapus baris berdasarkan token dan waktu sesi. Jika `affectedRows` bernilai nol, layanan mengembalikan `unauthorized`. Hasil yang sama berlaku saat profil tidak ditemukan.

Batas waktu dihitung ulang oleh `sessionCutoff()` sebagai waktu aplikasi saat ini dikurangi `30 × 24 × 60 × 60 × 1000` milidetik.

| Waktu pembuatan sesi | Profil dan logout | Pembersihan saat login valid |
| --- | --- | --- |
| `created_at >= batas` | Diterima bila token cocok | Dipertahankan |
| `created_at < batas` | Ditolak dengan 401 | Dihapus |

Membaca profil tidak mengubah batas waktu. Baris kedaluwarsa dapat tetap ada hingga login valid berikutnya. Pastikan jam server aplikasi dan MySQL selaras karena MySQL mengisi waktu pembuatan sedangkan aplikasi menghitung batas sesi.

## Migrasi skema

Riwayat awal terdiri dari [0000_lazy_maelstrom.sql](../drizzle/0000_lazy_maelstrom.sql) untuk tabel `user` dan [0001_chief_victor_mancha.sql](../drizzle/0001_chief_victor_mancha.sql) untuk tabel `session`, foreign key, dan indeks. [drizzle/meta/](../drizzle/meta/) menyimpan snapshot dan jurnal migrasi.

Untuk mengubah skema setelah instalasi awal, ikuti urutan berikut.

1. Ubah [src/db/schema.ts](../src/db/schema.ts). Pastikan konfigurasi koneksi tersedia karena Drizzle Kit mengimpor `src/db/config.ts` saat memuat konfigurasi.
2. Jalankan `bun run db:generate`. Tinjau SQL dan perubahan metadata di `drizzle/`, khususnya operasi yang dapat menghilangkan data.
3. Terapkan dan uji pada [database terpisah](pengujian.md#menjalankan-tes). Periksa dampak perubahan terhadap data lama sebelum migrasi pada database yang sudah berisi data.
4. Jalankan `bun run db:migrate` untuk target pengembangan yang telah diverifikasi. Simpan perubahan skema, SQL, dan metadata bersama dalam Git.

Repositori belum menyediakan skrip rollback. Siapkan cadangan sebelum perubahan berisiko dan gunakan migrasi koreksi jika skema yang sudah diterapkan perlu disesuaikan.

## Menambahkan endpoint

1. Tentukan metode, path, validasi input, kebutuhan autentikasi, status HTTP, dan respons.
2. Tempatkan logika domain dan kueri di `src/services/`. Pisahkan hasil layanan dari status HTTP agar bisa diuji langsung.
3. Tambahkan handler pada plugin yang sesuai di `src/routes/`. Jika membuat plugin Elysia baru, daftarkan dengan `.use(...)` di [src/app.ts](../src/app.ts).
4. Untuk operasi privat, periksa sesi aktif pada permintaan tersebut. Pembaca Bearer saat ini bersifat lokal di `user-route.ts`. Pendaftaran plugin baru tidak otomatis melindungi rute.
5. Tambahkan tes melalui `app.handle(new Request(...))` untuk kontrak HTTP dan tes layanan untuk efek ke database. Jalankan pemeriksaan tipe serta tes pada database uji.
6. Perbarui [daftar endpoint](../README.md#endpoint), [contoh API](api.md), dan [OpenAPI](openapi.yaml).

## Batasan implementasi

- Token sesi tersimpan langsung di MySQL. Akses baca ke tabel `session` dapat membuka token aktif. Batasi akses database dan hindari mencatat token.
- Rute akun mencatat kode galat internal tanpa parameter kueri. Respons validasi bawaan Elysia dapat menyertakan input sensitif saat pengembangan. Periksa juga catatan dari klien dan perantara HTTP.
- Validasi kata sandi saat ini hanya mengatur tipe dan panjang 1–72 karakter. Kode belum menerapkan pembatasan laju login, verifikasi email, pemulihan kata sandi, atau kebijakan kompleksitas.
- Aplikasi belum menyediakan konfigurasi TLS melalui variabel proyek, middleware autentikasi global, atau otomatisasi deployment. `bun run start` hanya menjalankan proses server.
