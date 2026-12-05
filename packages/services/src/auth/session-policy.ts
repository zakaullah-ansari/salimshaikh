import { createHash, createHmac, randomBytes } from "node:crypto"

export const SESSION_COOKIE_NAME = "sg_session" as const
export const IDLE_TTL_MS = 12 * 60 * 60 * 1000 // 12 hours
export const ABSOLUTE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
export const ROTATE_AFTER_MS = IDLE_TTL_MS / 2 // 6 hours (half-life)
/** Avoid a DB write on every request while never exceeding the 12h idle cap. */
export const IDLE_TOUCH_THRESHOLD_MS = 60 * 1000 // 1 minute

const TOKEN_BYTES = 32 // 256 bits of entropy
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function generateSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url")
}

export function isValidSessionTokenFormat(token: string): boolean {
  return BASE64URL_PATTERN.test(token)
}

/** HMAC-SHA-256 (keyed with SESSION_SECRET) — never store raw cookie tokens. */
export function hashSessionToken(token: string, sessionSecret: string): string {
  return createHmac("sha256", sessionSecret).update(token, "utf8").digest("hex")
}

/** Unkeyed SHA-256 for rate-limit identifiers (never log raw emails). */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex")
}

export interface SessionWindow {
  createdAt: Date
  expiresAt: Date
  idleExpiresAt: Date
}

export function initialSessionWindow(now: Date): SessionWindow {
  return {
    createdAt: now,
    expiresAt: new Date(now.getTime() + ABSOLUTE_TTL_MS),
    idleExpiresAt: new Date(now.getTime() + IDLE_TTL_MS),
  }
}

export function nextIdleExpiry(now: Date, absoluteExpiresAt: Date): Date {
  const candidate = now.getTime() + IDLE_TTL_MS
  return new Date(Math.min(candidate, absoluteExpiresAt.getTime()))
}

export function isSessionExpired(
  session: Pick<SessionWindow, "expiresAt" | "idleExpiresAt">,
  now: Date
): boolean {
  const nowMs = now.getTime()
  return (
    session.expiresAt.getTime() <= nowMs ||
    session.idleExpiresAt.getTime() <= nowMs
  )
}

export function shouldRotateSession(createdAt: Date, now: Date): boolean {
  return now.getTime() - createdAt.getTime() >= ROTATE_AFTER_MS
}

export function shouldTouchIdleExpiry(
  currentIdleExpiresAt: Date,
  nextIdleExpiresAt: Date
): boolean {
  return (
    nextIdleExpiresAt.getTime() - currentIdleExpiresAt.getTime() >=
    IDLE_TOUCH_THRESHOLD_MS
  )
}
