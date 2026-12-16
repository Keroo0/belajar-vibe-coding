# Referensi API

[README](../README.md) · [Swagger UI](http://localhost:3000/swagger) · [OpenAPI](openapi.yaml) · [Siklus hidup sesi](arsitektur.md#siklus-hidup-sesi)

Alamat lokal bawaan adalah `http://localhost:3000`. Gunakan `Content-Type: application/json` untuk kedua permintaan POST. GET dan DELETE tidak memerlukan body. Semua contoh respons di bawah menggunakan JSON. Nilai ID, token, waktu, dan durasi hanya contoh.

## Contoh alur di PowerShell

Jalankan setelah [server dan database siap](../README.md#mulai-cepat). Blok ini membuat akun baru dengan email acak di database lokal, memakai token dari hasil login, lalu menghapus sesi tersebut. Akun tetap tersimpan setelah logout. Gunakan database khusus uji jika tidak ingin menyimpan akun contoh di database pengembangan.

```powershell
$base = 'http://localhost:3000'
$email = "demo-$([guid]::NewGuid().ToString('N'))@example.com"
$password = [guid]::NewGuid().ToString('N')
$register = @{ name = 'Dina'; email = $email; password = $password } | ConvertTo-Json
$login = @{ email = $email; password = $password } | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "$base/api/user" -ContentType 'application/json' -Body $register
$session = Invoke-RestMethod -Method Post -Uri "$base/api/users/login" -ContentType 'application/json' -Body $login
$headers = @{ Authorization = "Bearer $($session.data)" }

$currentUser = Invoke-RestMethod -Method Get -Uri "$base/api/users/current" -Headers $headers
$currentUser.data
Invoke-RestMethod -Method Delete -Uri "$base/api/users/logout" -Headers $headers
```

Registrasi dan logout masing-masing menghasilkan `data = ok`. Profil harus memiliki email yang sama dengan `$email`. Untuk memeriksa pencabutan sesi, jalankan ulang permintaan GET dengan `$headers` yang sama. PowerShell akan melaporkan HTTP `401`.

## Format permintaan

| Properti | Registrasi | Login | Validasi |
| --- | --- | --- | --- |
| `name` | Wajib | Tidak diperlukan | String sepanjang 1–255 karakter |
| `email` | Wajib | Wajib | String berformat email, maksimal 255 karakter |
| `password` | Wajib | Wajib | String sepanjang 1–72 karakter |

Untuk profil dan logout, salin **nilai `data` dari login** ke header berikut. Jangan sertakan tanda kurung sudut.

```http
Authorization: Bearer <token>
```

Pembaca header mengabaikan kapitalisasi kata `Bearer`, menerima satu atau lebih karakter spasi putih sebagai pemisah, dan menolak token yang mengandung spasi. Kirim token persis seperti diterima. Klien tidak perlu mengurai UUID untuk mengetahui identitas pengguna.

## Pemeriksaan layanan

### GET /health

Mengembalikan lama proses berjalan dalam detik. Nilainya dapat berupa pecahan. Pemeriksaan ini tidak mengakses MySQL.

```json
{"status":"ok","uptime":12.58}
```

### GET /health/db

Menjalankan `SELECT 1` melalui pool aplikasi. Kegagalan kueri menghasilkan `503` meskipun proses HTTP masih aktif.

| HTTP | Respons |
| --- | --- |
| 200 | `{"status":"ok","database":"reachable"}` |
| 503 | `{"status":"error","database":"unreachable"}` |

## Akun dan sesi

### POST /api/user

Membuat akun dan menyimpan hash kata sandi. Registrasi belum membuat sesi. Gunakan endpoint login setelah menerima `201`.

```json
{
  "name": "Dina",
  "email": "dina@example.com",
  "password": "contoh-lokal-2026"
}
```

| HTTP | Respons atau kondisi |
| --- | --- |
| 201 | `{"data":"ok"}` |
| 409 | `{"error":"email sudah di gunakan"}` jika email sudah terdaftar |
| 422 | JSON rusak atau input melanggar skema |
| 500 | Terjadi kesalahan internal |

### POST /api/users/login

```json
{
  "email": "dina@example.com",
  "password": "contoh-lokal-2026"
}
```

Jika berhasil, server mengembalikan HTTP `200` dan satu token UUID baru.

```json
{"data":"724be060-4de7-4723-8ae0-c366bbaba299"}
```

| HTTP | Respons atau kondisi |
| --- | --- |
| 401 | `{"error":"email atau pw salah"}` untuk email tidak ditemukan maupun kata sandi salah |
| 422 | JSON rusak atau input melanggar skema |
| 500 | Terjadi kesalahan internal |

Login ulang membuat sesi tambahan. Setiap sesi berlaku selama 30 × 24 jam sejak dibuat. Respons login tidak memuat waktu kedaluwarsa. Jika sesi sudah tidak valid, klien perlu login kembali.

### GET /api/users/current

Memerlukan header Bearer. Respons `200` memuat data akun milik sesi yang masih aktif.

```json
{
  "data": {
    "id": 1,
    "name": "Dina",
    "email": "dina@example.com",
    "created_at": "2026-12-10T08:45:00.000Z"
  }
}
```

`id` berupa bilangan bulat. `created_at` adalah waktu pembuatan **akun** dalam format ISO 8601. Respons profil tidak memuat hash kata sandi maupun token. Galat yang mungkin adalah `401` dan `500`.

### DELETE /api/users/logout

Memerlukan header Bearer. Server menghapus satu sesi aktif yang cocok. Akun dan sesi lain tetap ada.

| HTTP | Respons atau kondisi |
| --- | --- |
| 200 | `{"data":"ok"}` |
| 401 | `{"error":"Unauthorize"}` termasuk jika token yang sama dipakai untuk logout kedua kali |
| 500 | Terjadi kesalahan internal |

## Penanganan galat

| Kondisi | HTTP | Tindakan klien |
| --- | --- | --- |
| Header hilang, format salah, token tidak dikenal, sudah dicabut, atau kedaluwarsa pada profil/logout | 401 | Respons `{"error":"Unauthorize"}`. Periksa header dan minta login ulang bila sesi tidak berlaku. |
| JSON tidak dapat diurai pada kedua POST | 422 | Respons `{"error":"Body tidak valid"}`. Perbaiki sintaks JSON. |
| JSON dapat diurai tetapi gagal validasi | 422 | Periksa properti wajib, tipe, panjang, dan format email. Struktur galat mengikuti Elysia dan dapat berbeda menurut lingkungan. |
| Handler akun menangkap galat tak terduga | 500 | Respons `{"error":"terjadi kesalahan pada server"}`. Periksa log server dan koneksi database. |

Gunakan status HTTP dan konteks endpoint untuk menentukan tindakan klien. Ejaan pesan di atas mengikuti [kode rute](../src/routes/user-route.ts).

**Lindungi data sensitif.** Dalam mode pengembangan, respons validasi Elysia dapat menyertakan nilai input, termasuk `password`. Hindari mencatat body login, respons validasi mentah, header `Authorization`, atau token login. Samarkan data tersebut sebelum membagikan laporan galat.
