import { describe, expect, it, vi } from "vitest"
import {
  DEFAULT_SEED_SITE_URL,
  SEED_ADVISORY_LOCK_KEY,
  SEED_ARGON2ID_PARAMS,
  AdminSeedEnvError,
  SeedSiteUrlError,
  applySeedPlan,
  assertSeedSiteUrlForTarget,
  buildSeedPlan,
  normalizeSeedSiteUrl,
  parseAdminSeedInput,
  type PortfolioBaseline,
  type SeedCollectionDelegate,
  type SeedDbClient,
  type SeedTxClient,
} from "@workspace/db/seed-plan"
import { formatSeedSummary, runSeed } from "../../../../packages/db/prisma/seed"
import * as baseline from "../../../../apps/web/data/profile"
import { ARGON2ID_PARAMS } from "../auth/password"

const SECRET_PASSWORD = "Step11SeedPassword!2026"

type Row = Record<string, unknown>

function clone<T>(value: T): T {
  return structuredClone(value)
}

function createFakeSeedDb(options: { failOnFaqInsert?: boolean } = {}) {
  const tables = {
    profile: new Map<string, Row>(),
    settings: new Map<string, Row>(),
    admin: [] as Row[],
    publication: [] as Row[],
    specialization: [] as Row[],
    teaching: [] as Row[],
    education: [] as Row[],
    faq: [] as Row[],
  }
  const calls = {
    transactions: 0,
    lockValues: [] as unknown[],
    hashes: 0,
    auditTouched: false,
  }

  const collection = <TRow extends object>(
    rows: Row[],
    uniqueKey?: "slug",
    fail = false
  ): SeedCollectionDelegate<TRow> => ({
    findMany: async (args) => {
      const select = args?.select
      const projected = select
        ? rows.map((row) =>
            Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]))
          )
        : rows.map(clone)
      return projected as TRow[]
    },
    createMany: async ({ data, skipDuplicates }) => {
      if (fail && data.length > 0) throw new Error("simulated insert failure")
      let count = 0
      for (const item of data) {
        if (
          uniqueKey &&
          rows.some((row) => row[uniqueKey] === item[uniqueKey])
        ) {
          if (skipDuplicates) continue
          throw new Error(`Unique constraint failed: ${uniqueKey}`)
        }
        rows.push({ id: `row-${rows.length + 1}`, ...clone(item) })
        count += 1
      }
      return { count }
    },
  })

  const makeTx = (state: typeof tables): SeedTxClient => ({
    $executeRaw: async (_strings, ...values) => {
      calls.lockValues.push(values[0])
      return 1
    },
    profile: {
      findUnique: async ({ where }) => {
        const row = state.profile.get(where.key)
        return row ? { key: String(row.key) } : null
      },
      create: async ({ data }) => {
        const key = String(data.key)
        if (state.profile.has(key)) throw new Error("profile PK conflict")
        state.profile.set(key, clone(data))
        return { key }
      },
    },
    settings: {
      findUnique: async ({ where }) => {
        const row = state.settings.get(where.key)
        return row ? { key: String(row.key) } : null
      },
      create: async ({ data }) => {
        const key = String(data.key)
        if (state.settings.has(key)) throw new Error("settings PK conflict")
        state.settings.set(key, clone(data))
        return { key }
      },
    },
    admin: {
      findUnique: async ({ where }) => {
        const row = state.admin.find((r) => r.email === where.email)
        return row ? { id: String(row.id) } : null
      },
      create: async ({ data }) => {
        if (state.admin.some((r) => r.email === data.email)) {
          throw new Error("admin email unique conflict")
        }
        const row = { id: `admin-${state.admin.length + 1}`, ...clone(data) }
        state.admin.push(row)
        return { id: String(row.id) }
      },
      count: async () => state.admin.length,
    },
    publication: collection(state.publication, "slug"),
    specialization: collection(state.specialization, "slug"),
    teaching: collection(state.teaching),
    education: collection(state.education),
    faq: collection(state.faq, undefined, options.failOnFaqInsert ?? false),
  })

  const db: SeedDbClient = {
    $transaction: async (run) => {
      calls.transactions += 1
      const snapshot = clone(tables)
      try {
        return await run(makeTx(tables))
      } catch (error) {
        // Restore in-memory snapshot to mirror real Postgres rollback.
        tables.profile = snapshot.profile
        tables.settings = snapshot.settings
        tables.admin = snapshot.admin
        tables.publication = snapshot.publication
        tables.specialization = snapshot.specialization
        tables.teaching = snapshot.teaching
        tables.education = snapshot.education
        tables.faq = snapshot.faq
        throw error
      }
    },
  }

  const hashPassword = vi.fn(async (plain: string) => {
    calls.hashes += 1
    return `$argon2id$test$${plain.length}`
  })

  return { db, tables, calls, hashPassword }
}

describe("Step 11 buildSeedPlan (sourced from apps/web/data/profile.ts)", () => {
  it("maps every verified baseline collection with schema-valid PUBLISHED inputs and 1-based order", () => {
    const plan = buildSeedPlan(baseline, {
      siteUrl: "https://salimshaikh.example///",
    })

    expect(plan.profile.name).toBe(baseline.profile.name)
    expect(plan.profile.title).toBe(baseline.profile.role)
    expect(plan.profile.bio).toBe(baseline.profile.bio.join("\n\n"))
    expect(plan.profile.heroLine1).toBe(baseline.profile.heroHeadlineLine1)
    expect(plan.profile.heroLine2).toBe(baseline.profile.heroHeadlineLine2)
    expect(plan.profile.socials).toEqual(baseline.socialLinks)
    expect(plan.profile.almaMaters).toEqual(baseline.almaMaters)
    expect(plan.profile.affiliationStrip).toEqual(baseline.affiliationStrip)
    expect(plan.profile.researchWorkflow).toEqual(baseline.researchWorkflow)
    expect(plan.profile.processStandards).toEqual(baseline.processStandards)
    expect(plan.profile.email).toBeNull()
    expect(plan.profile.status).toBe("PUBLISHED")

    expect(plan.settings.siteUrl).toBe("https://salimshaikh.example")
    expect(plan.settings.seoTitle).toContain(baseline.profile.name)
    expect(plan.settings.seoDescription).toContain(baseline.profile.tagline)

    expect(plan.publications).toHaveLength(baseline.publications.length)
    expect(plan.specializations).toHaveLength(baseline.researchAreas.length)
    expect(plan.teaching).toHaveLength(baseline.courses.length)
    expect(plan.education).toHaveLength(baseline.education.length)
    expect(plan.faqs).toHaveLength(baseline.faqs.length)

    for (const [index, item] of plan.publications.entries()) {
      const source = baseline.publications[index]!
      expect(item.order).toBe(index + 1)
      expect(item.input.slug).toBe(source.id)
      expect(item.input.title).toBe(source.title)
      expect(item.input.scholarUrl).toBe(source.scholarUrl)
      expect(item.input.topics).toEqual(source.topics)
      expect(item.input.status).toBe("PUBLISHED")
      // Never fabricate co-authors, DOIs, or exact day-level dates.
      expect(item.input.authors).toEqual([])
      expect(item.input.doi).toBeNull()
      expect(item.input.publishedAt).toBeNull()
    }

    for (const [index, area] of plan.specializations.entries()) {
      const source = baseline.researchAreas[index]!
      expect(area.order).toBe(index + 1)
      expect(area.input.slug).toBe(source.id)
      expect(area.input.icon).toBe(source.icon)
      expect(area.input.visual).toBe(source.visual)
      expect(area.input.flagship).toBe(source.flagship ?? false)
      expect(area.input.wide).toBe(source.wide ?? false)
    }

    expect(plan.teaching.map((t) => t.input.title)).toEqual(
      baseline.courses.map((c) => c.title)
    )
    expect(plan.education[0]?.input).toMatchObject({
      degree: "Ph.D.",
      institution: "Amity University, Jaipur",
      awardedOn: "16th May 2024",
      isDoctorate: true,
    })
    expect(plan.faqs.map((f) => f.input.question)).toEqual(
      baseline.faqs.map((f) => f.question)
    )
  })

  it("falls back to loopback site URL and strips trailing slashes like settings-service", () => {
    expect(normalizeSeedSiteUrl(undefined)).toBe(DEFAULT_SEED_SITE_URL)
    expect(normalizeSeedSiteUrl("  https://example.com/  ")).toBe(
      "https://example.com"
    )
    expect(buildSeedPlan().settings.siteUrl).toBe(DEFAULT_SEED_SITE_URL)
    expect(() => normalizeSeedSiteUrl("javascript:alert(1)")).toThrow()
  })

  it("locks argon2id parameters to @workspace/services and derives a stable signed lock key", () => {
    expect(SEED_ARGON2ID_PARAMS).toEqual(ARGON2ID_PARAMS)
    expect(Number.isInteger(SEED_ADVISORY_LOCK_KEY)).toBe(true)
    expect(SEED_ADVISORY_LOCK_KEY).not.toBe(0)
  })

  it("rejects duplicate baseline natural keys before any DB work", () => {
    const duplicated: PortfolioBaseline = {
      ...baseline,
      courses: [baseline.courses[0]!, { ...baseline.courses[0]!, id: "copy" }],
    }
    expect(() => buildSeedPlan(duplicated)).toThrow(/Duplicate course title/)
  })
})

describe("Step 11 parseAdminSeedInput", () => {
  it("returns null when no ADMIN_SEED_* variable is set", () => {
    expect(parseAdminSeedInput({})).toBeNull()
  })

  it("normalizes email and defaults name from verified profile", () => {
    expect(
      parseAdminSeedInput({
        ADMIN_SEED_EMAIL: "  Admin@Example.COM ",
        ADMIN_SEED_PASSWORD: SECRET_PASSWORD,
      })
    ).toEqual({
      email: "admin@example.com",
      name: baseline.profile.name,
      password: SECRET_PASSWORD,
    })
  })

  it("rejects partial/invalid bootstrap env naming keys only (never the password)", () => {
    for (const env of [
      { ADMIN_SEED_EMAIL: "admin@example.com" },
      {
        ADMIN_SEED_EMAIL: "not-an-email",
        ADMIN_SEED_PASSWORD: SECRET_PASSWORD,
      },
      { ADMIN_SEED_PASSWORD: "short" },
    ]) {
      let thrown: unknown
      try {
        parseAdminSeedInput(env)
      } catch (error) {
        thrown = error
      }
      expect(thrown).toBeInstanceOf(AdminSeedEnvError)
      const message = (thrown as Error).message
      expect(message).toContain("ADMIN_SEED_")
      expect(message).not.toContain(SECRET_PASSWORD)
      expect(message).not.toContain("short")
    }
  })
})

describe("Step 11 applySeedPlan (idempotent & non-destructive)", () => {
  it("creates baseline once; second run inserts zero rows and never rehashes or resets admin password", async () => {
    const { db, tables, calls, hashPassword } = createFakeSeedDb()
    const plan = buildSeedPlan(baseline, { siteUrl: "https://example.com/" })
    const admin = {
      email: "admin@example.com",
      name: "Dr. Salim G. Shaikh",
      password: SECRET_PASSWORD,
    }

    const first = await applySeedPlan(db, plan, { admin, hashPassword })
    expect(first).toEqual({
      profile: "created",
      settings: "created",
      publications: { created: 4, skippedExisting: 0 },
      specializations: { created: 6, skippedExisting: 0 },
      teaching: { created: 8, skippedExisting: 0 },
      education: { created: 3, skippedExisting: 0 },
      faqs: { created: 5, skippedExisting: 0 },
      admin: "created",
      lockAcquired: true,
      auditRowsWritten: 0,
    })
    expect(calls.lockValues).toEqual([SEED_ADVISORY_LOCK_KEY])
    expect(hashPassword).toHaveBeenCalledTimes(1)
    const storedHash = tables.admin[0]?.passwordHash

    const second = await applySeedPlan(db, plan, {
      admin: { ...admin, password: "DifferentNewPassword!2026" },
      hashPassword,
    })
    expect(second).toEqual({
      profile: "existing",
      settings: "existing",
      publications: { created: 0, skippedExisting: 4 },
      specializations: { created: 0, skippedExisting: 6 },
      teaching: { created: 0, skippedExisting: 8 },
      education: { created: 0, skippedExisting: 3 },
      faqs: { created: 0, skippedExisting: 5 },
      admin: "existing-password-unchanged",
      lockAcquired: true,
      auditRowsWritten: 0,
    })
    expect(hashPassword).toHaveBeenCalledTimes(1)
    expect(tables.admin).toHaveLength(1)
    expect(tables.admin[0]?.passwordHash).toBe(storedHash)
    expect(calls.transactions).toBe(2)
    expect(calls.auditTouched).toBe(false)
    expect(formatSeedSummary(second).join("\n")).toContain(
      "Admin: existing-password-unchanged"
    )
  })

  it("preserves admin-edited singletons, adopts same-title custom slugs, and never resurrects soft-deleted rows", async () => {
    const { db, tables, hashPassword } = createFakeSeedDb()
    tables.profile.set("default", {
      key: "default",
      name: "Edited Name",
      tagline: "Admin-edited tagline",
    })
    const firstPub = baseline.publications[0]!
    tables.publication.push({
      id: "custom-pub",
      slug: "my-custom-slug",
      title: `  ${firstPub.title.toLowerCase()}  `,
      status: "DRAFT",
    })
    tables.faq.push({
      id: "deleted-faq",
      question: baseline.faqs[0]!.question.toUpperCase(),
      deletedAt: "2026-01-01T00:00:00.000Z",
    })
    tables.teaching.push({
      id: "deleted-course",
      title: baseline.courses[0]!.title,
      deletedAt: "2026-01-01T00:00:00.000Z",
    })

    const summary = await applySeedPlan(db, buildSeedPlan(), {
      admin: null,
      hashPassword,
    })
    expect(summary.profile).toBe("existing")
    expect(tables.profile.get("default")?.tagline).toBe("Admin-edited tagline")
    expect(summary.publications).toEqual({ created: 3, skippedExisting: 1 })
    expect(tables.publication).toHaveLength(4)
    expect(summary.faqs).toEqual({ created: 4, skippedExisting: 1 })
    expect(tables.faq).toHaveLength(5)
    expect(
      tables.faq.filter((row) =>
        String(row.question).toLowerCase().startsWith("what are dr. shaikh")
      )
    ).toHaveLength(1)
    expect(summary.teaching).toEqual({ created: 7, skippedExisting: 1 })
    expect(tables.teaching).toHaveLength(8)
    expect(summary.admin).toBe("skipped-no-env")
    expect(hashPassword).not.toHaveBeenCalled()

    tables.admin.push({ id: "a1", email: "owner@example.com" })
    const again = await applySeedPlan(db, buildSeedPlan(), {
      admin: null,
      hashPassword,
    })
    expect(again.admin).toBe("skipped-existing-admins")
  })

  it("rolls back the whole transaction when any batch fails", async () => {
    const { db, tables } = createFakeSeedDb({ failOnFaqInsert: true })
    await expect(
      applySeedPlan(db, buildSeedPlan(), {
        admin: null,
        hashPassword: async () => "unused",
      })
    ).rejects.toThrow("simulated insert failure")
    expect(tables.profile.size).toBe(0)
    expect(tables.settings.size).toBe(0)
    expect(tables.publication).toHaveLength(0)
    expect(tables.specialization).toHaveLength(0)
    expect(tables.teaching).toHaveLength(0)
    expect(tables.education).toHaveLength(0)
    expect(tables.faq).toHaveLength(0)
  })
})

describe("Step 11 CLI runSeed env guard", () => {
  it("fails fast naming DATABASE_URL / DIRECT_URL when no live Postgres URL is configured", async () => {
    await expect(runSeed({})).rejects.toThrow(/DATABASE_URL \(or DIRECT_URL\)/)
    await expect(
      runSeed({
        DATABASE_URL: "postgresql://offline:offline@localhost:5432/offline",
      })
    ).rejects.toThrow(/DATABASE_URL \(or DIRECT_URL\)/)
  })
})

describe("Seed site-URL guard (canonical URLs must never point at localhost)", () => {
  const REMOTE_DB =
    "postgresql://u:p@ep-cool-name-pooler.ap-south-1.aws.neon.tech/db?sslmode=require"

  it("allows anything when the database itself is local", () => {
    for (const DATABASE_URL of [
      "postgresql://u:p@localhost:5432/db",
      "postgresql://u:p@127.0.0.1:5432/db",
      "postgresql://u:p@[::1]:5432/db",
    ]) {
      expect(() => assertSeedSiteUrlForTarget({ DATABASE_URL })).not.toThrow()
      expect(() =>
        assertSeedSiteUrlForTarget({
          DATABASE_URL,
          NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        })
      ).not.toThrow()
    }
  })

  it("leaves missing/malformed connection strings to the CLI's own guard", () => {
    expect(() => assertSeedSiteUrlForTarget({})).not.toThrow()
    expect(() =>
      assertSeedSiteUrlForTarget({ DATABASE_URL: "not a url" })
    ).not.toThrow()
  })

  it("refuses a remote database without NEXT_PUBLIC_SITE_URL (would default to localhost)", () => {
    expect(() =>
      assertSeedSiteUrlForTarget({ DATABASE_URL: REMOTE_DB })
    ).toThrow(SeedSiteUrlError)
    expect(() =>
      assertSeedSiteUrlForTarget({
        DIRECT_URL: REMOTE_DB,
        NEXT_PUBLIC_SITE_URL: "  ",
      })
    ).toThrow(/NEXT_PUBLIC_SITE_URL is not set/)
  })

  it("refuses loopback, http:// and unparseable site URLs against a remote database", () => {
    for (const NEXT_PUBLIC_SITE_URL of [
      "http://localhost:3000",
      "https://localhost",
      "https://127.0.0.1",
      "https://app.localhost",
      "http://salimshaikh.com",
      "salimshaikh.com",
    ]) {
      expect(() =>
        assertSeedSiteUrlForTarget({
          DATABASE_URL: REMOTE_DB,
          NEXT_PUBLIC_SITE_URL,
        })
      ).toThrow(SeedSiteUrlError)
    }
  })

  it("accepts a public https origin against a remote database", () => {
    expect(() =>
      assertSeedSiteUrlForTarget({
        DATABASE_URL: REMOTE_DB,
        NEXT_PUBLIC_SITE_URL: "https://salimshaikh.com",
      })
    ).not.toThrow()
  })

  it("honours the explicit SEED_ALLOW_LOCAL_SITE_URL=1 escape hatch only", () => {
    const env = {
      DATABASE_URL: REMOTE_DB,
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    }
    expect(() =>
      assertSeedSiteUrlForTarget({ ...env, SEED_ALLOW_LOCAL_SITE_URL: "1" })
    ).not.toThrow()
    expect(() =>
      assertSeedSiteUrlForTarget({ ...env, SEED_ALLOW_LOCAL_SITE_URL: "true" })
    ).toThrow(SeedSiteUrlError)
  })

  it("runSeed refuses before touching the database", async () => {
    await expect(
      runSeed({
        DATABASE_URL: REMOTE_DB,
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      })
    ).rejects.toThrow(SeedSiteUrlError)
  })
})
