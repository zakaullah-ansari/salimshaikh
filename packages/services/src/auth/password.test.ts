import { describe, expect, it } from "vitest"
import {
  ARGON2ID_PARAMS,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  needsPasswordRehash,
  normalizeEmail,
  verifyPassword,
} from "./password"

describe("password (argon2id OWASP floor)", () => {
  it("hashes with argon2id m=19456,t=2,p=1 and verifies", async () => {
    const hash = await hashPassword("correct-horse-battery-staple-1")
    expect(hash.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true)
    expect(await verifyPassword(hash, "correct-horse-battery-staple-1")).toBe(
      true
    )
    expect(await verifyPassword(hash, "wrong-password")).toBe(false)
    expect(needsPasswordRehash(hash)).toBe(false)
  })

  it("dummy hash is a valid OWASP-strength argon2id hash that rejects unknown passwords", async () => {
    expect(
      DUMMY_PASSWORD_HASH.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")
    ).toBe(true)
    expect(needsPasswordRehash(DUMMY_PASSWORD_HASH)).toBe(false)
    expect(await verifyPassword(DUMMY_PASSWORD_HASH, "any-attempt")).toBe(false)
  })

  it("returns false instead of throwing on malformed stored hashes", async () => {
    expect(await verifyPassword("not-a-hash", "pw")).toBe(false)
  })

  it("flags weaker hashes for transparent rehash on next login", async () => {
    const argon2 = (await import("argon2")).default
    const weak = await argon2.hash("pw-long-enough-123", {
      type: argon2.argon2id,
      memoryCost: 4096,
      timeCost: 1,
      parallelism: 1,
    })
    expect(needsPasswordRehash(weak)).toBe(true)
    expect(ARGON2ID_PARAMS.memoryCost).toBe(19_456)
  })

  it("normalizes email case and surrounding whitespace", () => {
    expect(normalizeEmail("  Admin@Example.COM ")).toBe("admin@example.com")
  })
})
