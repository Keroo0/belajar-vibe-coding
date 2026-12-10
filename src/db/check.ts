import { sql } from 'drizzle-orm'
import { db, pool } from './client'

try {
  const [rows] = await db.execute(sql`select 1 as ok`)
  console.log('Koneksi database OK:', rows)
} catch (error) {
  console.error('Koneksi database gagal:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await pool.end()
}
