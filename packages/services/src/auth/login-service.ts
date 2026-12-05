import { getPrisma, toAdminPublic, type PrismaClient } from "@workspace/db"
import type { AdminPublic, LoginInput } from "@workspace/schemas"
import { ServiceError } from "../errors"
import type { Clock, RateLimitPort } from "../ports"
import { systemClock } from "../ports"
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  needsPasswordRehash,
  normalizeEmail,
  verifyPassword,
} from "./password"
import { sha256Hex } from "./session-policy"
import { issueSession, type IssuedSession } from "./session-service"

/** Identical message for unknown email, wrong password, and malformed hash. */
export const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect."
export const RATE_LIMITED_MESSAGE =
  "Too many sign-in attempts. Try again in 15 minutes."

export interface LoginRequestMeta {
  ip: string | null
  userAgent: string | null
}

export interface LoginDeps {
  rateLimiter: RateLimitPort
  sessionSecret: string
  clock?: Clock
  db?: PrismaClient
}

export interface LoginSuccess {
  admin: AdminPublic
  session: IssuedSession
}

export function loginRateLimitKey(
  ip: string | null,
  normalizedEmail: string
): string {
  return `${ip?.trim() || "unknown"}:${sha256Hex(normalizedEmail)}`
}

/**
 * Authenticates the single seeded admin. Rate limiting runs before credential
 * lookup (keyed by IP + SHA-256 of normalized email) and fails closed. Unknown
 * emails still run a full argon2id verification against `DUMMY_PASSWORD_HASH`.
 */
export async function loginWithPassword(
  input: LoginInput,
  meta: LoginRequestMeta,
  deps: LoginDeps
): Promise<LoginSuccess> {
  const email = normalizeEmail(input.email)
  const limited = await deps.rateLimiter.limit(
    loginRateLimitKey(meta.ip, email)
  )
  if (!limited.success) {
    throw new ServiceError("RATE_LIMITED", RATE_LIMITED_MESSAGE)
  }

  const db = deps.db ?? getPrisma()
  const now = (deps.clock ?? systemClock).now()
  const admin = await db.admin.findUnique({ where: { email } })

  const candidateHash = admin?.passwordHash ?? DUMMY_PASSWORD_HASH
  const passwordOk = await verifyPassword(candidateHash, input.password)

  if (!admin || !passwordOk) {
    throw new ServiceError("UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE)
  }

  const upgradedHash = needsPasswordRehash(admin.passwordHash)
    ? await hashPassword(input.password)
    : undefined

  const updated = await db.admin.update({
    where: { id: admin.id },
    data: {
      lastLoginAt: now,
      ...(upgradedHash ? { passwordHash: upgradedHash } : {}),
    },
  })

  const session = await issueSession(
    admin.id,
    deps.sessionSecret,
    { ip: meta.ip, userAgent: meta.userAgent },
    now,
    db
  )

  return { admin: toAdminPublic(updated), session }
}
