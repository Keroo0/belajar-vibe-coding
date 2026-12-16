import { and, eq, gte, lt } from 'drizzle-orm'
import { db } from '../db/client'
import { sessions, users } from '../db/schema'

const dummyPasswordHash = await Bun.password.hash('dummy-password')

const SESSION_TTL_DAYS = 30
const sessionCutoff = () => new Date(Date.now() - SESSION_TTL_DAYS * 24 * 60 * 60 * 1000)

export type RegisterUserInput = {
  name: string
  email: string
  password: string
}

export type RegisterUserResult = { ok: true } | { ok: false; reason: 'email_taken' }

export async function registerUser(input: RegisterUserInput): Promise<RegisterUserResult> {
  const passwordHash = await Bun.password.hash(input.password)

  try {
    await db.insert(users).values({
      name: input.name,
      email: input.email,
      password: passwordHash,
    })
    return { ok: true }
  } catch (error) {
    const databaseError = error as { code?: string; cause?: { code?: string } }
    if (databaseError.code === 'ER_DUP_ENTRY' || databaseError.cause?.code === 'ER_DUP_ENTRY') {
      return { ok: false, reason: 'email_taken' }
    }
    throw error
  }
}

export type LoginUserInput = {
  email: string
  password: string
}

export type LoginUserResult = { ok: true; token: string } | { ok: false; reason: 'invalid_credentials' }

export async function loginUser(input: LoginUserInput): Promise<LoginUserResult> {
  const [user] = await db
    .select({ id: users.id, password: users.password })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1)

  if (!user) {
    await Bun.password.verify(input.password, dummyPasswordHash)
    return { ok: false, reason: 'invalid_credentials' }
  }

  if (!(await Bun.password.verify(input.password, user.password))) {
    return { ok: false, reason: 'invalid_credentials' }
  }

  await db.delete(sessions).where(lt(sessions.createdAt, sessionCutoff()))

  const token = crypto.randomUUID()
  await db.insert(sessions).values({ token, userId: user.id })

  return { ok: true, token }
}

export type GetCurrentUserResult =
  | { ok: true; user: { id: number; name: string; email: string; createdAt: Date } }
  | { ok: false; reason: 'unauthorized' }

export async function getCurrentUser(token: string): Promise<GetCurrentUserResult> {
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gte(sessions.createdAt, sessionCutoff())))
    .limit(1)

  if (!row) return { ok: false, reason: 'unauthorized' }
  return { ok: true, user: row }
}

export type LogoutUserResult = { ok: true } | { ok: false; reason: 'unauthorized' }

export async function logoutUser(token: string): Promise<LogoutUserResult> {
  const [result] = await db
    .delete(sessions)
    .where(and(eq(sessions.token, token), gte(sessions.createdAt, sessionCutoff())))

  if (result.affectedRows === 0) return { ok: false, reason: 'unauthorized' }
  return { ok: true }
}