import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import { allowPublicKeyRetrieval, dbConfig } from './config'

// Pool tidak membuka koneksi sampai query pertama, jadi aplikasi tetap bisa start tanpa database hidup.
// Default false. Set DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true hanya untuk MySQL lokal tanpa TLS.
const pool = mysql.createPool({ ...dbConfig, allowPublicKeyRetrieval })

export const db = drizzle(pool)
export { pool }
