import { Elysia, t } from 'elysia'
import { loginUser, registerUser } from '../services/user-service'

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