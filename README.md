# belajar-vibe-coding

Fondasi backend API: Bun + TypeScript, Elysia untuk HTTP, Drizzle ORM untuk MySQL.
Belum ada fitur bisnis, model domain, autentikasi, atau deployment.

## Prasyarat

- [Bun](https://bun.sh) 1.2+
- MySQL 8.4 yang berjalan di `127.0.0.1:3307`

## Menjalankan MySQL (Windows, tanpa installer)

MySQL 8.4.9 di mesin ini dipasang portable di `D:\dev\mysql`, tanpa service Windows.
`D:\dev\mysql\server\bin` sudah ditambahkan ke PATH user, jadi `mysql` dan `mysqld` bisa dipanggil langsung dari terminal baru:

```powershell
mysqld --defaults-file="D:\dev\mysql\my.ini" --console
```

Database `app_dev` dan user `app` sudah dibuat. Untuk menghentikan server, tekan `Ctrl+C` di jendela tersebut.

Kalau memakai MySQL lain (XAMPP, Laragon, server remote), cukup sesuaikan `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME` di `.env`.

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
| GET    | `/health`     | `{"status":"ok","uptime":...}`                 |
| GET    | `/health/db`  | `{"status":"ok","database":"reachable"}`, 503 bila DB tidak bisa diakses |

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

Schema masih kosong, jadi `db:generate` saat ini menghasilkan "No schema changes".
Alur generate dan migrate sudah diuji end-to-end terhadap MySQL lokal.

## Keputusan teknis

- Port MySQL `3307`, bukan `3306`, agar tidak bentrok dengan MySQL lain di mesin ini.
- `allowPublicKeyRetrieval: true` di `src/db/client.ts` hanya untuk MySQL lokal tanpa TLS
  (MySQL 8.4 memakai `caching_sha2_password`). Untuk server non-lokal, pakai TLS atau
  `serverPublicKey` dan hapus opsi itu.
- Kredensial dibaca per field (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
  dari satu modul `src/db/config.ts`, dipakai bersama oleh aplikasi dan `drizzle.config.ts`.
- Pool koneksi dibuat lazy: aplikasi tetap start walau database mati, dan
  `/health/db` melaporkan statusnya.
- Kredensial asli hanya ada di `.env` (di-gitignore). Repo hanya menyimpan `.env.example`.
