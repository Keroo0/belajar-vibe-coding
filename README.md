# belajar-vibe-coding

Fondasi backend API: Bun + TypeScript, Elysia untuk HTTP, Drizzle ORM untuk MySQL.
Mencakup registrasi, login, get current user, dan logout; middleware autentikasi dan deployment belum tersedia.

## Prasyarat

- [Bun](https://bun.sh) 1.2+
- MySQL 8.4 yang berjalan di `127.0.0.1:3307`

## Menjalankan MySQL

Pastikan MySQL 8.4 berjalan dan konfigurasi koneksi tersedia di `.env`.
Salin `.env.example` menjadi `.env`, lalu isi nilainya sesuai lingkungan lokal.
Jangan commit `.env` atau membagikan nilai credential-nya.

## Setup proyek

```bash
bun install
cp .env.example .env
bun run db:migrate
bun run dev
```

`bun run dev` menjalankan server dengan auto-reload di `http://localhost:3000`.

## Endpoint

| Method | Path          | Respons                                        |
| ------ | ------------- | ---------------------------------------------- |
| GET    | `/health`     | `{"status":"ok","uptime":...}`              |
| GET    | `/health/db`  | `{"status":"ok","database":"reachable"}`, 503 bila DB tidak bisa diakses |
| POST   | `/api/user`   | Registrasi user baru                           |
| POST   | `/api/users/login` | Login dan membuat session user                 |
| GET    | `/api/users/current` | Data user pemilik token `Authorization: Bearer <token>` |
| DELETE | `/api/users/logout` | Hapus session milik token `Authorization: Bearer <token>` |

### Registrasi user

Kirim JSON berisi `name`, `email`, dan `password` ke `POST /api/user`.
Password di-hash sebelum disimpan dan tidak dikembalikan dalam respons.

```json
{
  "name": "Nama User",
  "email": "user@example.com",
  "password": "<your-password>"
}
```

- `201 Created`: `{"data":"ok"}`
- `409 Conflict`: `{"error":"email sudah di gunakan"}` untuk email duplikat.
- `422 Unprocessable Entity`: body tidak valid.
- `500 Internal Server Error`: terjadi kesalahan server tanpa detail internal.

### Login user

Kirim JSON berisi `email` dan `password` ke `POST /api/users/login`.
Password dibandingkan dengan hash yang tersimpan. Login berhasil membuat row
session baru dan mengembalikan token UUID.

```json
{
  "email": "user@example.com",
  "password": "<your-password>"
}
```

- `200 OK`: `{"data":"<uuid-token>"}`
- `401 Unauthorized`: `{"error":"email atau pw salah"}` untuk email atau password yang salah.
- `422 Unprocessable Entity`: body tidak valid.
- `500 Internal Server Error`: terjadi kesalahan server tanpa detail internal.

Token session berlaku 30 hari sejak login dan tidak diperpanjang otomatis. Tidak ada
refresh token. Perlakukan token sebagai rahasia dan jangan gunakan untuk autentikasi
produksi tanpa kebijakan pencabutan session.

Session yang lebih tua dari 30 hari dianggap tidak valid dan ditolak dengan `401`.

### Get current user

Kirim token dari login pada header:

```
Authorization: Bearer <uuid-token>
```

- `200 OK`:
  ```json
  {
    "data": {
      "id": 1,
      "name": "Nama User",
      "email": "user@example.com",
      "created_at": "2026-12-10T08:45:00.000Z"
    }
  }
  ```
- `401 Unauthorized`: `{"error":"Unauthorize"}` bila header tidak ada, formatnya bukan
  `Bearer <token>`, atau token tidak ada di tabel `session`.
- `500 Internal Server Error`: terjadi kesalahan server tanpa detail internal.

Token dibaca dari tabel `session`, bukan dari tabel `user`. `password` dan `token`
tidak pernah dikembalikan dalam respons.

### Logout user

Kirim token dari login pada header:

```
Authorization: Bearer <uuid-token>
```

- `200 OK`: `{"data":"ok"}`. Row session dengan token itu dihapus.
- `401 Unauthorized`: `{"error":"Unauthorize"}` bila header tidak ada, formatnya bukan
  `Bearer <token>`, atau token tidak ada di tabel `session` (termasuk token yang sudah
  di-logout dan dipakai lagi).
- `500 Internal Server Error`: terjadi kesalahan server tanpa detail internal.

Setelah logout, token yang sama ditolak oleh `GET /api/users/current`. Logout hanya
menghapus satu session; tidak ada endpoint untuk logout semua perangkat.

Session yang lebih tua dari 30 hari dianggap tidak valid dan ditolak dengan `401`.

Route baru: buat file di `src/routes/`, ekspor `Elysia` instance, lalu `.use(...)` di `src/app.ts`.

## Script

| Script              | Fungsi                                             |
| ------------------- | -------------------------------------------------- |
| `bun run dev`       | Jalankan server dengan watch mode                  |
| `bun run start`     | Jalankan server sekali                            |
| `bun run typecheck` | Pemeriksaan tipe TypeScript                       |
| `bun run db:check`  | Uji koneksi database memakai kredensial `DB_*` di `.env` |
| `bun run db:generate` | Buat file SQL migrasi dari `src/db/schema.ts`   |
| `bun run db:migrate`  | Terapkan migrasi ke database                    |

## Migrasi

1. Tambahkan tabel di `src/db/schema.ts`.
2. `bun run db:generate` membuat SQL baru di `drizzle/`.
3. `bun run db:migrate` menerapkannya.

Skema `user` dan `session` dikelola di `src/db/schema.ts`. Jalankan
`bun run db:generate` untuk membuat migrasi dan `bun run db:migrate` untuk menerapkannya.
Migrasi membutuhkan database MySQL yang sudah tersedia.

## Keputusan teknis

- Port MySQL `3307`, bukan `3306`, agar tidak bentrok dengan MySQL lain di mesin ini.
- `allowPublicKeyRetrieval` dikendalikan `DB_ALLOW_PUBLIC_KEY_RETRIEVAL`, default `false`.
  Set `true` hanya untuk MySQL lokal tanpa TLS (MySQL 8.4 memakai `caching_sha2_password`).
  Untuk server non-lokal, pakai TLS atau `serverPublicKey` dan biarkan flag `false`.
- Kredensial dibaca per field (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
  dari satu modul `src/db/config.ts`, dipakai bersama oleh aplikasi dan `drizzle.config.ts`.
- Pool koneksi dibuat lazy: aplikasi tetap start walau database mati, dan
  `/health/db` melaporkan statusnya.
- Kredensial asli hanya ada di `.env` (di-gitignore). Repo hanya menyimpan `.env.example`.
