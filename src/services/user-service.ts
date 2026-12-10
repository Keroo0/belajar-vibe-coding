import { hash } from 'bcryptjs'
import { db } from '../db/client'
import { users } from '../db/schema'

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