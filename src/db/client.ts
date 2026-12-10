import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import { dbConfig } from './config'

// Pool tidak membuka koneksi sampai query pertama, jadi aplikasi tetap bisa start tanpa database hidup.
// allowPublicKeyRetrieval hanya untuk MySQL lokal tanpa TLS, lihat README.
const pool = mysql.createPool({ ...dbConfig, allowPublicKeyRetrieval: true })

export const db = drizzle(pool)
export { pool }
