import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'

const url = process.env.DATABASE_URL

if (!url) {
  throw new Error('DATABASE_URL belum diatur. Salin .env.example menjadi .env lalu sesuaikan nilainya.')
}

// Pool tidak membuka koneksi sampai query pertama, jadi aplikasi tetap bisa start tanpa database hidup.
const pool = mysql.createPool(url)

export const db = drizzle(pool)
export { pool }
