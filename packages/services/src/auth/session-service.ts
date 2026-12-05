import { getPrisma, toAdminPublic, type PrismaClient } from "@workspace/db"
import type { AdminPublic } from "@workspace/schemas"
import {
  generateSessionToken,
  hashSessionToken,
  initialSessionWindow,
  isSessionExpired,
  isValidSessionTokenFormat,
  nextIdleExpiry,
  shouldRotateSession,
  shouldTouchIdleExpiry,
} from "./session-policy"

export interface SessionMetadata {
  ip?: string | null
  userAgent?: string | null
}

export interface IssuedSession {
  rawToken: string
  expiresAt: Date
  idleExpiresAt: Date
}

export interface ValidatedSession {
  admin: AdminPublic
  sessionId: string
  /** Non-null when the session crossed its 6h half-life and was rotated. */
  rotatedRawToken: string | null
  rotatedExpiresAt: Date | null
}

type DbClient = PrismaClient

function clampMeta(
  value: string | null | undefined,
  max: number
): string | null {
  if (!value) return null
  return value.slice(0, max)
}

export async function issueSession(
  adminId: string,
  sessionSecret: string,
  meta: SessionMetadata = {},
  now: Date = new Date(),
  db: DbClient = getPrisma()
): Promise<IssuedSession> {
  const rawToken = generateSessionToken()
  const window = initialSessionWindow(now)

  await db.session.create({
    data: {
      tokenHash: hashSessionToken(rawToken, sessionSecret),
      adminId,
      expiresAt: window.expiresAt,
      idleExpiresAt: window.idleExpiresAt,
      createdAt: window.createdAt,
      ip: clampMeta(meta.ip, 64),
      userAgent: clampMeta(meta.userAgent, 512),
    },
  })

  return {
    rawToken,
    expiresAt: window.expiresAt,
    idleExpiresAt: window.idleExpiresAt,
  }
}

/**
 * Validates a raw cookie token, enforces 12h idle + 7d absolute expiry, slides
 * the idle window (throttled to 1 write/minute), and rotates at 6h half-life
 * inside a short atomic transaction. Rotation keeps the original 7d absolute
 * `expiresAt` so sessions can never live past 7 days through refresh.
 */
export interface ValidateSessionOptions {
  now?: Date
  /**
   * Rotate at 6h half-life. Server Actions pass `true` (can set cookies);
   * Server Components/layouts pass `false` because Next forbids setting cookies
   * during RSC render — rotating there would orphan the browser's old cookie.
   */
  rotate?: boolean
}

export async function validateSession(
  rawToken: string | undefined,
  sessionSecret: string,
  options: ValidateSessionOptions = {},
  db: DbClient = getPrisma()
): Promise<ValidatedSession | null> {
  const { now = new Date(), rotate = true } = options
  if (!rawToken || !isValidSessionTokenFormat(rawToken)) return null

  const tokenHash = hashSessionToken(rawToken, sessionSecret)
  const existing = await db.session.findUnique({
    where: { tokenHash },
    include: { admin: true },
  })

  if (!existing) return null

  if (isSessionExpired(existing, now)) {
    await db.session.deleteMany({ where: { id: existing.id } })
    return null
  }

  const idleExpiresAt = nextIdleExpiry(now, existing.expiresAt)

  if (rotate && shouldRotateSession(existing.createdAt, now)) {
    const rotatedRawToken = generateSessionToken()
    const rotated = await db.$transaction(async (tx) => {
      // Atomic claim: concurrent requests sharing the old token cannot both rotate.
      const claimed = await tx.session.deleteMany({
        where: { id: existing.id },
      })
      if (claimed.count === 0) return null

      return tx.session.create({
        data: {
          tokenHash: hashSessionToken(rotatedRawToken, sessionSecret),
          adminId: existing.adminId,
          expiresAt: existing.expiresAt,
          idleExpiresAt,
          createdAt: now,
          rotatedFromId: existing.id,
          ip: existing.ip,
          userAgent: existing.userAgent,
        },
        include: { admin: true },
      })
    })

    if (!rotated) return null

    return {
      admin: toAdminPublic(rotated.admin),
      sessionId: rotated.id,
      rotatedRawToken,
      rotatedExpiresAt: rotated.expiresAt,
    }
  }

  if (shouldTouchIdleExpiry(existing.idleExpiresAt, idleExpiresAt)) {
    await db.session.updateMany({
      where: { id: existing.id },
      data: { idleExpiresAt },
    })
  }

  return {
    admin: toAdminPublic(existing.admin),
    sessionId: existing.id,
    rotatedRawToken: null,
    rotatedExpiresAt: null,
  }
}

export async function revokeSession(
  rawToken: string | undefined,
  sessionSecret: string,
  db: DbClient = getPrisma()
): Promise<void> {
  if (!rawToken || !isValidSessionTokenFormat(rawToken)) return
  await db.session.deleteMany({
    where: { tokenHash: hashSessionToken(rawToken, sessionSecret) },
  })
}

export async function revokeAllSessions(
  adminId: string,
  db: DbClient = getPrisma()
): Promise<void> {
  await db.session.deleteMany({ where: { adminId } })
}
