import argon2 from "argon2"

/** OWASP Password Storage Cheat Sheet minimum for argon2id. */
export const ARGON2ID_PARAMS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const

/**
 * Real argon2id(m=19456,t=2,p=1) hash verified against unknown emails so
 * account-existence timing stays indistinguishable from a wrong password.
 */
export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$LKLrOLP4BQwoq/jf08gsGQ$8lGIvcNaAuOUIr2ZvTmRBwA6lu1I36opUGfDhqcJbc8"

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    ...ARGON2ID_PARAMS,
  })
}

export async function verifyPassword(
  encodedHash: string,
  plainPassword: string
): Promise<boolean> {
  try {
    return await argon2.verify(encodedHash, plainPassword)
  } catch {
    // Malformed stored hash must behave like a mismatch, never a 500 leak.
    return false
  }
}

export function needsPasswordRehash(encodedHash: string): boolean {
  return argon2.needsRehash(encodedHash, ARGON2ID_PARAMS)
}
