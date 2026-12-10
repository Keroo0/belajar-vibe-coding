import { compare, hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { db } from '../db/client'
import { sessions, users } from '../db/schema'

export type RegisterUserInput = {
  name: string
  email: string
  password: string
}

export type RegisterUserResult = { ok: true } | { ok: false; reason: 'email_taken' }

export async function registerUser(input: RegisterUserInput): Promise<RegisterUserResult> {
  const passwordHash = await hash(input.password, 10)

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

  if (!user || !(await compare(input.password, user.password))) {
    return { ok: false, reason: 'invalid_credentials' }
  }

  const token = crypto.randomUUID()
  await db.insert(sessions).values({ token, userId: user.id })

  return { ok: true, token }
}