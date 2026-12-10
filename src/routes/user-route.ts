import { Elysia, t } from 'elysia'
import { getCurrentUser, loginUser, logoutUser, registerUser } from '../services/user-service'

function readBearerToken(header: string | undefined): string | null {
  if (!header) return null
  const [scheme, token] = header.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null
  return token
}

export const userRoutes = new Elysia({ prefix: '/api' })
  .post(
    '/user',
    async ({ body, set }) => {
      try {
        const result = await registerUser(body)
        if (!result.ok) {
          set.status = 409
          return { error: 'email sudah di gunakan' }
        }

        set.status = 201
        return { data: 'ok' }
      } catch {
        set.status = 500
        return { error: 'terjadi kesalahan pada server' }
      }
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        email: t.String({ format: 'email' }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .post(
    '/users/login',
    async ({ body, set }) => {
      try {
        const result = await loginUser(body)
        if (!result.ok) {
          set.status = 401
          return { error: 'email atau pw salah' }
        }

        set.status = 200
        return { data: result.token }
      } catch {
        set.status = 500
        return { error: 'terjadi kesalahan pada server' }
      }
    },
    {
      body: t.Object({
        email: t.String({ format: 'email' }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .get('/users/current', async ({ headers, set }) => {
    try {
      const token = readBearerToken(headers.authorization)
      if (!token) {
        set.status = 401
        return { error: 'Unauthorize' }
      }

      const result = await getCurrentUser(token)
      if (!result.ok) {
        set.status = 401
        return { error: 'Unauthorize' }
      }

      set.status = 200
      return {
        data: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          created_at: result.user.createdAt,
        },
      }
    } catch (error) {
      // Hanya kode error: pesan Drizzle bisa memuat nilai token pada bagian params.
      const typed = error as { code?: string; cause?: { code?: string } }
      const code = typed.code ?? typed.cause?.code ?? 'unknown'
      console.error('GET /api/users/current gagal:', code)
      set.status = 500
      return { error: 'terjadi kesalahan pada server' }
    }
  })
  .delete('/users/logout', async ({ headers, set }) => {
    try {
      const token = readBearerToken(headers.authorization)
      if (!token) {
        set.status = 401
        return { error: 'Unauthorize' }
      }

      const result = await logoutUser(token)
      if (!result.ok) {
        set.status = 401
        return { error: 'Unauthorize' }
      }

      set.status = 200
      return { data: 'ok' }
    } catch (error) {
      const typed = error as { code?: string; cause?: { code?: string } }
      const code = typed.code ?? typed.cause?.code ?? 'unknown'
      console.error('DELETE /api/users/logout gagal:', code)
      set.status = 500
      return { error: 'terjadi kesalahan pada server' }
    }
  })