import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'
import { app } from '../src/app'
import { db, pool } from '../src/db/client'
import { sessions, users } from '../src/db/schema'
import { getCurrentUser, loginUser, logoutUser, registerUser } from '../src/services/user-service'

const password = 'rahasia'
const email = `test-${crypto.randomUUID()}@example.com`
const legacyEmail = `legacy-${crypto.randomUUID()}@example.com`
const createdEmails = [email, legacyEmail]

beforeAll(async () => {
  const result = await registerUser({ name: 'Test', email, password })
  if (!result.ok) throw new Error('gagal menyiapkan user uji')
})

afterAll(async () => {
  const rows = await db.select({ id: users.id }).from(users).where(inArray(users.email, createdEmails))
  const ids = rows.map((row) => row.id)
  if (ids.length > 0) {
    await db.delete(sessions).where(inArray(sessions.userId, ids))
    await db.delete(users).where(inArray(users.id, ids))
  }
  await pool.end()
})

describe('validasi route', () => {
  test('name lebih dari 255 karakter ditolak 422', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/user', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'a'.repeat(300), email: 'x@example.com', password }),
      }),
    )
    expect(response.status).toBe(422)
  })

  test('email lebih dari 255 karakter ditolak 422', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/user', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Test', email: `${'a'.repeat(250)}@example.com`, password }),
      }),
    )
    expect(response.status).toBe(422)
  })
})

describe('alur auth', () => {
  test('email duplikat ditolak', async () => {
    expect(await registerUser({ name: 'Test', email, password })).toEqual({
      ok: false,
      reason: 'email_taken',
    })
  })

  test('password salah ditolak', async () => {
    expect(await loginUser({ email, password: 'salah' })).toEqual({
      ok: false,
      reason: 'invalid_credentials',
    })
  })

  test('login, current, lalu logout', async () => {
    const login = await loginUser({ email, password })
    if (!login.ok) throw new Error('login gagal')

    const current = await getCurrentUser(login.token)
    expect(current.ok && current.user.email).toBe(email)

    expect(await logoutUser(login.token)).toEqual({ ok: true })
    expect(await getCurrentUser(login.token)).toEqual({ ok: false, reason: 'unauthorized' })
  })

  test('session lebih dari 30 hari ditolak', async () => {
    const login = await loginUser({ email, password })
    if (!login.ok) throw new Error('login gagal')

    await db
      .update(sessions)
      .set({ createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(sessions.token, login.token))

    expect(await getCurrentUser(login.token)).toEqual({ ok: false, reason: 'unauthorized' })
    expect(await logoutUser(login.token)).toEqual({ ok: false, reason: 'unauthorized' })
  })

  test('user dengan hash bcrypt lama tetap bisa login', async () => {
    const bcryptHash = await Bun.password.hash(password, { algorithm: 'bcrypt' })
    await db.insert(users).values({ name: 'Legacy', email: legacyEmail, password: bcryptHash })

    const login = await loginUser({ email: legacyEmail, password })
    expect(login.ok).toBe(true)
  })
})
