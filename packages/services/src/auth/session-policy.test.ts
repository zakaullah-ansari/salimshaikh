import { describe, expect, it } from "vitest"
import {
  ABSOLUTE_TTL_MS,
  IDLE_TTL_MS,
  ROTATE_AFTER_MS,
  generateSessionToken,
  hashSessionToken,
  initialSessionWindow,
  isSessionExpired,
  isValidSessionTokenFormat,
  nextIdleExpiry,
  shouldRotateSession,
  shouldTouchIdleExpiry,
} from "./session-policy"

const t0 = new Date("2026-12-04T00:00:00.000Z")

describe("session policy", () => {
  it("generates 256-bit base64url tokens and validates format", () => {
    const token = generateSessionToken()
    expect(token).toHaveLength(43)
    expect(isValidSessionTokenFormat(token)).toBe(true)
    expect(generateSessionToken()).not.toBe(token)
    expect(isValidSessionTokenFormat("short")).toBe(false)
    expect(isValidSessionTokenFormat(`${token}+`)).toBe(false)
  })

  it("hashes tokens with keyed HMAC-SHA-256 (64 hex chars, secret-dependent)", () => {
    const token = generateSessionToken()
    const a = hashSessionToken(token, "secret-a-32-chars-minimum-xxxxxxxx")
    const b = hashSessionToken(token, "secret-b-32-chars-minimum-xxxxxxxx")
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toBe(b)
    expect(a).not.toContain(token)
  })

  it("sets 12h idle and 7d absolute windows", () => {
    const w = initialSessionWindow(t0)
    expect(w.expiresAt.getTime() - t0.getTime()).toBe(ABSOLUTE_TTL_MS)
    expect(w.idleExpiresAt.getTime() - t0.getTime()).toBe(IDLE_TTL_MS)
  })

  it("clamps idle expiry so sliding never extends past 7d absolute expiry", () => {
    const nearEnd = new Date(t0.getTime() + ABSOLUTE_TTL_MS - 60 * 60 * 1000)
    const idle = nextIdleExpiry(
      nearEnd,
      new Date(t0.getTime() + ABSOLUTE_TTL_MS)
    )
    expect(idle.getTime()).toBe(t0.getTime() + ABSOLUTE_TTL_MS)
  })

  it("expires on or after either idle or absolute deadline", () => {
    const w = initialSessionWindow(t0)
    expect(isSessionExpired(w, new Date(t0.getTime() + IDLE_TTL_MS - 1))).toBe(
      false
    )
    expect(isSessionExpired(w, new Date(t0.getTime() + IDLE_TTL_MS))).toBe(true)
    expect(
      isSessionExpired(
        { idleExpiresAt: w.expiresAt, expiresAt: w.expiresAt },
        new Date(w.expiresAt.getTime())
      )
    ).toBe(true)
  })

  it("rotates exactly at the 6h half-life boundary", () => {
    expect(
      shouldRotateSession(t0, new Date(t0.getTime() + ROTATE_AFTER_MS - 1))
    ).toBe(false)
    expect(
      shouldRotateSession(t0, new Date(t0.getTime() + ROTATE_AFTER_MS))
    ).toBe(true)
  })

  it("throttles idle DB writes to at most once per minute", () => {
    const current = new Date(t0.getTime() + IDLE_TTL_MS)
    expect(
      shouldTouchIdleExpiry(current, new Date(current.getTime() + 30_000))
    ).toBe(false)
    expect(
      shouldTouchIdleExpiry(current, new Date(current.getTime() + 60_000))
    ).toBe(true)
  })
})
