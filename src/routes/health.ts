import { Elysia } from 'elysia'
import { sql } from 'drizzle-orm'
import { db } from '../db/client'

export const healthRoutes = new Elysia({ prefix: '/health' })
  .get('/', () => ({ status: 'ok' as const, uptime: process.uptime() }))
  .get('/db', async ({ set }) => {
    try {
      await db.execute(sql`select 1`)
      return { status: 'ok' as const, database: 'reachable' as const }
    } catch {
      set.status = 503
      return { status: 'error' as const, database: 'unreachable' as const }
    }
  })
