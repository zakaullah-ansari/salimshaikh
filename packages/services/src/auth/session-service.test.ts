import type { PrismaClient } from "@workspace/db"
import { describe, expect, it } from "vitest"
import {
  ABSOLUTE_TTL_MS,
  IDLE_TTL_MS,
  ROTATE_AFTER_MS,
  generateSessionToken,
  hashSessionToken,
} from "./session-policy"
import { issueSession, revokeSession, validateSession } from "./session-service"

const SECRET = "unit-test-session-secret-at-least-32-chars"
const ADMIN = {
  id: "3f6b6b5e-1f44-4b1d-9f7c-6b7d0b0a1c2d",
  email: "admin@example.com",
  passwordHash: "$argon2id$never-exposed",
  name: "Dr. Salim G. Shaikh",
  role: "ADMIN" as const,
  lastLoginAt: null,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
}

type Row = {
  id: string
  tokenHash: string
  adminId: string
  expiresAt: Date
  idleExpiresAt: Date
  rotatedFromId: string | null
  ip: string | null
  userAgent: string | null
  createdAt: Date
}

function memoryDb() {
  const rows = new Map<string, Row>()
  let counter = 0
  const db = {
    session: {
      create: async ({
        data,
      }: {
        data: Omit<Row, "id" | "rotatedFromId"> & {
          rotatedFromId?: string | null
        }
      }) => {
        const row: Row = {
          ...data,
          id: `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`,
          rotatedFromId: data.rotatedFromId ?? null,
        }
        rows.set(row.id, row)
        return { ...row, admin: ADMIN }
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        const row = [...rows.values()].find(
          (r) => r.tokenHash === where.tokenHash
        )
        return row ? { ...row, admin: ADMIN } : null
      },
      deleteMany: async ({
        where,
      }: {
        where: { id?: string; tokenHash?: string }
      }) => {
        let count = 0
        for (const [id, row] of rows) {
          if (
            (where.id && row.id === where.id) ||
            (where.tokenHash && row.tokenHash === where.tokenHash)
          ) {
            rows.delete(id)
            count++
          }
        }
        return { count }
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string }
        data: { idleExpiresAt: Date }
      }) => {
        const row = rows.get(where.id)
        if (!row) return { count: 0 }
        rows.set(where.id, { ...row, idleExpiresAt: data.idleExpiresAt })
        return { count: 1 }
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
      fn(db),
  }
  return { db: db as unknown as PrismaClient, rows }
}

describe("session lifecycle", () => {
  const t0 = new Date("2026-12-04T00:00:00.000Z")

  it("rejects missing, malformed, and unknown tokens without DB writes", async () => {
    const { db, rows } = memoryDb()
    expect(await validateSession(undefined, SECRET, {}, db)).toBeNull()
    expect(await validateSession("bad", SECRET, {}, db)).toBeNull()
    expect(
      await validateSession(generateSessionToken(), SECRET, {}, db)
    ).toBeNull()
    expect(rows.size).toBe(0)
  })

  it("validates a fresh session and never exposes passwordHash", async () => {
    const { db } = memoryDb()
    const issued = await issueSession(
      ADMIN.id,
      SECRET,
      { ip: "1.1.1.1" },
      t0,
      db
    )
    const result = await validateSession(
      issued.rawToken,
      SECRET,
      { now: new Date(t0.getTime() + 5000) },
      db
    )
    expect(result?.admin.email).toBe("admin@example.com")
    expect("passwordHash" in (result?.admin ?? {})).toBe(false)
    expect(result?.rotatedRawToken).toBeNull()
  })

  it("deletes idle-expired sessions and rejects them", async () => {
    const { db, rows } = memoryDb()
    const issued = await issueSession(ADMIN.id, SECRET, {}, t0, db)
    const result = await validateSession(
      issued.rawToken,
      SECRET,
      { now: new Date(t0.getTime() + IDLE_TTL_MS) },
      db
    )
    expect(result).toBeNull()
    expect(rows.size).toBe(0)
  })

  it("rotates at 6h half-life, revokes old token, and preserves 7d absolute expiry", async () => {
    const { db, rows } = memoryDb()
    const issued = await issueSession(ADMIN.id, SECRET, {}, t0, db)
    const t6h = new Date(t0.getTime() + ROTATE_AFTER_MS)
    const rotated = await validateSession(
      issued.rawToken,
      SECRET,
      { now: t6h },
      db
    )

    expect(rotated?.rotatedRawToken).not.toBeNull()
    expect(rotated?.rotatedExpiresAt?.getTime()).toBe(
      t0.getTime() + ABSOLUTE_TTL_MS
    )
    expect(rows.size).toBe(1)
    expect(
      await validateSession(issued.rawToken, SECRET, { now: t6h }, db)
    ).toBeNull()
    const again = await validateSession(
      rotated!.rotatedRawToken!,
      SECRET,
      { now: new Date(t6h.getTime() + 1000) },
      db
    )
    expect(again?.admin.id).toBe(ADMIN.id)
  })

  it("does not rotate in RSC mode (rotate: false) so browser cookies stay valid", async () => {
    const { db, rows } = memoryDb()
    const issued = await issueSession(ADMIN.id, SECRET, {}, t0, db)
    const result = await validateSession(
      issued.rawToken,
      SECRET,
      { now: new Date(t0.getTime() + ROTATE_AFTER_MS), rotate: false },
      db
    )
    expect(result?.rotatedRawToken).toBeNull()
    expect(rows.size).toBe(1)
  })

  it("rejects the absolute 7d boundary even after recent activity", async () => {
    const { db } = memoryDb()
    const issued = await issueSession(ADMIN.id, SECRET, {}, t0, db)
    // Active every 6h all week (each hop < 12h idle); idle clamps at 7d absolute.
    let liveToken = issued.rawToken
    for (let hop = 1; hop <= 27; hop++) {
      const step = await validateSession(
        liveToken,
        SECRET,
        { now: new Date(t0.getTime() + hop * 6 * 60 * 60 * 1000) },
        db
      )
      expect(step).not.toBeNull()
      liveToken = step!.rotatedRawToken ?? liveToken
    }
    const nearEnd = new Date(t0.getTime() + ABSOLUTE_TTL_MS - 60_000)
    expect(
      await validateSession(liveToken, SECRET, { now: nearEnd }, db)
    ).not.toBeNull()
    expect(
      await validateSession(
        liveToken,
        SECRET,
        { now: new Date(t0.getTime() + ABSOLUTE_TTL_MS) },
        db
      )
    ).toBeNull()
  })

  it("revokes on logout", async () => {
    const { db, rows } = memoryDb()
    const issued = await issueSession(ADMIN.id, SECRET, {}, t0, db)
    await revokeSession(issued.rawToken, SECRET, db)
    expect(rows.size).toBe(0)
    expect(await validateSession(issued.rawToken, SECRET, {}, db)).toBeNull()
  })
})
