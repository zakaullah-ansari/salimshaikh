import { describe, expect, it } from "vitest"
import { assertAdmin, ServiceError } from "../errors"
import { redactSensitive } from "./audit-service"

describe("redactSensitive", () => {
  it("redacts credential-like keys recursively and serializes dates", () => {
    const out = redactSensitive({
      title: "Published paper",
      passwordHash: "$argon2id$...",
      nested: [{ sessionToken: "raw-token", views: 3 }],
      sessionSecret: "shhh",
      when: new Date("2026-12-04T00:00:00.000Z"),
    }) as Record<string, unknown>

    expect(out.title).toBe("Published paper")
    expect(out.passwordHash).toBe("[redacted]")
    expect(out.sessionSecret).toBe("[redacted]")
    expect(out.when).toBe("2026-12-04T00:00:00.000Z")
    expect(out.nested).toEqual([{ sessionToken: "[redacted]", views: 3 }])
  })
})

describe("assertAdmin", () => {
  it("rejects missing actors and non-admin roles", () => {
    expect(() => assertAdmin(null)).toThrow(ServiceError)
    expect(() =>
      assertAdmin({
        id: "3f6b6b5e-1f44-4b1d-9f7c-6b7d0b0a1c2d",
        email: "a@b.co",
        // @ts-expect-error testing runtime role rejection
        role: "VIEWER",
      })
    ).toThrow(ServiceError)
  })

  it("accepts the seeded ADMIN actor", () => {
    const actor = {
      id: "3f6b6b5e-1f44-4b1d-9f7c-6b7d0b0a1c2d",
      email: "admin@example.com",
      role: "ADMIN" as const,
    }
    expect(() => assertAdmin(actor)).not.toThrow()
  })
})
