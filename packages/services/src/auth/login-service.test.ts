import type { PrismaClient } from "@workspace/db"
import { describe, expect, it, vi } from "vitest"
import { ServiceError } from "../errors"
import type { RateLimitPort } from "../ports"
import {
  INVALID_CREDENTIALS_MESSAGE,
  RATE_LIMITED_MESSAGE,
  loginRateLimitKey,
  loginWithPassword,
} from "./login-service"
import { hashPassword } from "./password"

const SECRET = "test-session-secret-with-32-plus-chars"
const NOW = new Date("2026-12-04T12:00:00.000Z")

function adminRow(passwordHash: string) {
  return {
    id: "3f6b6b5e-1f44-4b1d-9f7c-6b7d0b0a1c2d",
    email: "admin@example.com",
    passwordHash,
    name: "Dr. Salim G. Shaikh",
    role: "ADMIN" as const,
    lastLoginAt: null,
    createdAt: NOW,
    updatedAt: NOW,
  }
}

function fakeDb(row: ReturnType<typeof adminRow> | null) {
  const findUnique = vi.fn(async () => row)
  const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    ...row!,
    ...data,
  }))
  const sessionCreate = vi.fn(
    async ({ data }: { data: Record<string, unknown> }) => data
  )
  const db = {
    admin: { findUnique, update },
    session: { create: sessionCreate },
  } as unknown as PrismaClient
  return { db, findUnique, update, sessionCreate }
}

const allowAll: RateLimitPort = { limit: async () => ({ success: true }) }

describe("loginWithPassword", () => {
  it("fails closed before any DB lookup when rate limited", async () => {
    const { db, findUnique } = fakeDb(null)
    const limiter: RateLimitPort = { limit: async () => ({ success: false }) }

    await expect(
      loginWithPassword(
        { email: "admin@example.com", password: "whatever" },
        { ip: "203.0.113.10", userAgent: "vitest" },
        { rateLimiter: limiter, sessionSecret: SECRET, db }
      )
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      safeMessage: RATE_LIMITED_MESSAGE,
    })
    expect(findUnique).not.toHaveBeenCalled()
  })

  it("returns the identical message for unknown email and wrong password, running argon2id both times", async () => {
    const realHash = await hashPassword("real-password-12345")
    const unknown = fakeDb(null)
    const wrongPw = fakeDb(adminRow(realHash))

    const t1 = performance.now()
    const errUnknown = await loginWithPassword(
      { email: "nobody@example.com", password: "wrong-password-1" },
      { ip: "203.0.113.10", userAgent: "vitest" },
      { rateLimiter: allowAll, sessionSecret: SECRET, db: unknown.db }
    ).catch((e: unknown) => e as ServiceError)
    const d1 = performance.now() - t1

    const t2 = performance.now()
    const errWrong = await loginWithPassword(
      { email: "admin@example.com", password: "wrong-password-1" },
      { ip: "203.0.113.10", userAgent: "vitest" },
      { rateLimiter: allowAll, sessionSecret: SECRET, db: wrongPw.db }
    ).catch((e: unknown) => e as ServiceError)
    const d2 = performance.now() - t2

    expect(errUnknown).toBeInstanceOf(ServiceError)
    expect(errWrong).toBeInstanceOf(ServiceError)
    expect((errUnknown as ServiceError).safeMessage).toBe(
      INVALID_CREDENTIALS_MESSAGE
    )
    expect((errWrong as ServiceError).safeMessage).toBe(
      INVALID_CREDENTIALS_MESSAGE
    )
    // Both paths must pay real argon2id cost (typically 30–150ms), never a fast-path return.
    expect(d1).toBeGreaterThan(10)
    expect(d2).toBeGreaterThan(10)
    expect(unknown.update).not.toHaveBeenCalled()
    expect(wrongPw.update).not.toHaveBeenCalled()
  })

  it("normalizes email, stores only HMAC token hash, and never exposes passwordHash", async () => {
    const realHash = await hashPassword("real-password-12345")
    const { db, findUnique, update, sessionCreate } = fakeDb(adminRow(realHash))
    const limit = vi.fn(async (_key: string) => ({ success: true }))

    const result = await loginWithPassword(
      { email: "  ADMIN@Example.com ", password: "real-password-12345" },
      { ip: "203.0.113.10", userAgent: "vitest" },
      {
        rateLimiter: { limit },
        sessionSecret: SECRET,
        clock: { now: () => NOW },
        db,
      }
    )

    expect(findUnique).toHaveBeenCalledWith({
      where: { email: "admin@example.com" },
    })
    expect(limit).toHaveBeenCalledWith(
      loginRateLimitKey("203.0.113.10", "admin@example.com")
    )
    expect(limit.mock.calls[0]?.[0]).not.toContain("admin@example.com")
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { lastLoginAt: NOW } })
    )
    const stored = sessionCreate.mock.calls[0]?.[0]?.data as {
      tokenHash: string
    }
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(stored.tokenHash).not.toBe(result.session.rawToken)
    expect("passwordHash" in result.admin).toBe(false)
  })

  it("keys rate limits per IP + hashed email", () => {
    const a = loginRateLimitKey("1.1.1.1", "admin@example.com")
    expect(a).not.toContain("admin@example.com")
    expect(loginRateLimitKey("1.1.1.1", "admin@example.com")).toBe(a)
    expect(loginRateLimitKey("2.2.2.2", "admin@example.com")).not.toBe(a)
    expect(loginRateLimitKey("1.1.1.1", "other@example.com")).not.toBe(a)
  })
})
