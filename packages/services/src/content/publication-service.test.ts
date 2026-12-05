import { describe, expect, it, vi } from "vitest"
import type { PrismaClient, PublicationRow } from "@workspace/db"
import {
  decodePublicationForm,
  parseCommaList,
  parseLines,
  type Actor,
  type PublicationInput,
} from "@workspace/schemas"
import {
  ServiceError,
  createPublication,
  listAdminPublications,
  listPublicPublications,
  updatePublication,
} from "@workspace/services"

const ADMIN: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const PUB_ID = "22222222-2222-4222-8222-222222222222"
const OTHER_ID = "33333333-3333-4333-8333-333333333333"
const NOW = new Date("2026-03-01T09:00:00.000Z")
const clock = { now: () => NOW }

function makeRow(overrides: Partial<PublicationRow> = {}): PublicationRow {
  return {
    id: PUB_ID,
    slug: "optimized-ensemble-classifier",
    title: "Development of optimized ensemble classifier",
    venue: "Biomedical Signal Processing and Control",
    publisher: "Elsevier",
    type: "JOURNAL",
    year: 2023,
    authors: ["Shaikh, S. G."],
    topics: ["Dengue Prediction"],
    abstract: null,
    doi: null,
    url: null,
    scholarUrl: "https://scholar.google.com/scholar?q=test",
    isReview: false,
    publishedAt: null,
    status: "DRAFT",
    order: 0,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  }
}

function validInput(
  overrides: Partial<PublicationInput> = {}
): PublicationInput {
  return {
    slug: "optimized-ensemble-classifier",
    title: "Development of optimized ensemble classifier",
    venue: "Biomedical Signal Processing and Control",
    publisher: "Elsevier",
    type: "JOURNAL",
    year: 2023,
    authors: ["Shaikh, S. G."],
    topics: ["Dengue Prediction"],
    abstract: null,
    doi: null,
    url: null,
    scholarUrl: "https://scholar.google.com/scholar?q=test",
    isReview: false,
    publishedAt: null,
    status: "DRAFT",
    ...overrides,
  }
}

function mockDb(
  overrides: Record<string, unknown> = {},
  options: { existingRow?: PublicationRow | null } = {}
) {
  const existingRow = options.existingRow ?? null
  let lastWrittenData: Partial<PublicationRow> = {}
  const publication = {
    findFirst: vi.fn(async (args?: { select?: unknown }) =>
      args?.select ? null : existingRow
    ),
    findUnique: vi.fn(async (_args?: { where: { id: string } }) =>
      existingRow ? { ...existingRow, ...lastWrittenData } : null
    ),
    findMany: vi.fn(async () => []),
    count: vi.fn(async () => 0),
    groupBy: vi.fn(async () => []),
    aggregate: vi.fn(async () => ({ _max: { order: null as number | null } })),
    create: vi.fn(async ({ data }: { data: Partial<PublicationRow> }) =>
      makeRow({ ...data, id: PUB_ID } as Partial<PublicationRow>)
    ),
    updateMany: vi.fn(async ({ data }: { data: Partial<PublicationRow> }) => {
      lastWrittenData = data
      return { count: 1 }
    }),
    ...overrides,
  }
  return {
    db: { publication } as unknown as PrismaClient,
    publication,
  }
}

describe("FormData decoders", () => {
  it("preserves commas in newline-delimited authors and dedupes entries", () => {
    expect(parseLines(" Shaikh, S. G. \n\nDoe, J.\nShaikh, S. G. ")).toEqual([
      "Shaikh, S. G.",
      "Doe, J.",
    ])
    expect(
      parseCommaList("Dengue Prediction, IoT & Wearables\nDengue Prediction")
    ).toEqual(["Dengue Prediction", "IoT & Wearables"])
  })

  it("decodePublicationForm reads only allowlisted fields and normalizes types", () => {
    const fd = new FormData()
    fd.set("title", "  My Paper  ")
    fd.set("slug", "my-paper")
    fd.set("venue", "Elsevier")
    fd.set("type", "JOURNAL")
    fd.set("year", "2024")
    fd.set("authors", "Shaikh, S. G.\nDoe, J.")
    fd.set("topics", "Dengue Prediction, Recommender Systems")
    fd.set("isReview", "true")
    fd.set("status", "PUBLISHED")
    fd.set("evil", "ignored")
    fd.set("__proto__", "ignored")

    const decoded = decodePublicationForm(fd)
    expect(decoded).not.toHaveProperty("evil")
    expect(decoded.authors).toEqual(["Shaikh, S. G.", "Doe, J."])
    expect(decoded.topics).toEqual(["Dengue Prediction", "Recommender Systems"])
    expect(decoded.isReview).toBe(true)
    expect(decoded.url).toBe("")
  })

  it("treats blank numeric fields as undefined so Zod reports required", () => {
    const fd = new FormData()
    fd.set("year", "   ")
    expect(decodePublicationForm(fd).year).toBeUndefined()
  })
})

describe("createPublication", () => {
  it("rejects unauthenticated callers before touching the DB", async () => {
    const { db, publication } = mockDb()
    await expect(
      createPublication(null, validInput(), db)
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    })
    expect(publication.findFirst).not.toHaveBeenCalled()
  })

  it("creates drafts with publishedAt=null and appends to max order + 1", async () => {
    const { db, publication } = mockDb({
      aggregate: vi.fn(async () => ({ _max: { order: 4 } })),
    })
    const created = await createPublication(ADMIN, validInput(), db, clock)
    expect(created.status).toBe("DRAFT")
    expect(created.publishedAt).toBeNull()
    expect(publication.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ order: 5, publishedAt: null }),
    })
  })

  it("stamps clock.now() when created directly as PUBLISHED without explicit date", async () => {
    const { db, publication } = mockDb()
    await createPublication(
      ADMIN,
      validInput({ status: "PUBLISHED" }),
      db,
      clock
    )
    expect(publication.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ publishedAt: NOW }),
    })
  })

  it("throws CONFLICT with slug fieldErrors when slug is taken (including soft-deleted)", async () => {
    const { db } = mockDb({
      findFirst: vi.fn(async () => ({ id: OTHER_ID })),
    })
    await expect(
      createPublication(ADMIN, validInput(), db, clock)
    ).rejects.toMatchObject({
      code: "CONFLICT",
      fieldErrors: { slug: [expect.stringMatching(/already in use/i)] },
    })
  })

  it("maps P2002 race-condition collisions to CONFLICT on slug", async () => {
    const p2002 = Object.assign(new Error("unique"), {
      code: "P2002",
      meta: { target: ["slug"] },
    })
    const { db } = mockDb({
      create: vi.fn(async () => {
        throw p2002
      }),
    })
    await expect(
      createPublication(ADMIN, validInput(), db, clock)
    ).rejects.toMatchObject({
      code: "CONFLICT",
      fieldErrors: { slug: [expect.stringMatching(/already in use/i)] },
    })
  })
})

describe("updatePublication", () => {
  it("throws NOT_FOUND for missing or soft-deleted rows", async () => {
    const { db } = mockDb({ findFirst: vi.fn(async () => null) })
    await expect(
      updatePublication(ADMIN, PUB_ID, validInput(), db, clock)
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("skips slug lookup when unchanged, and excludes self when slug changes", async () => {
    const existing = makeRow()
    const unchanged = mockDb({}, { existingRow: existing })
    await updatePublication(ADMIN, PUB_ID, validInput(), unchanged.db, clock)
    expect(unchanged.publication.findFirst).toHaveBeenCalledTimes(1)

    const changed = mockDb({}, { existingRow: existing })
    const outcome = await updatePublication(
      ADMIN,
      PUB_ID,
      validInput({ slug: "brand-new-slug" }),
      changed.db,
      clock
    )
    expect(outcome.before.slug).toBe(existing.slug)
    expect(outcome.after.slug).toBe("brand-new-slug")
    expect(changed.publication.findFirst).toHaveBeenNthCalledWith(2, {
      where: { slug: "brand-new-slug", id: { not: PUB_ID } },
      select: { id: true },
    })
  })

  it("rejects with CONFLICT when compare-and-swap detects a concurrent change", async () => {
    const { db } = mockDb(
      { updateMany: vi.fn(async () => ({ count: 0 })) },
      { existingRow: makeRow({ status: "DRAFT" }) }
    )
    await expect(
      updatePublication(ADMIN, PUB_ID, validInput(), db, clock)
    ).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("blocks direct status changes on ARCHIVED rows", async () => {
    const { db, publication } = mockDb({
      findFirst: vi.fn(async () => makeRow({ status: "ARCHIVED" })),
    })
    await expect(
      updatePublication(
        ADMIN,
        PUB_ID,
        validInput({ status: "PUBLISHED" }),
        db,
        clock
      )
    ).rejects.toMatchObject({ code: "CONFLICT" })
    expect(publication.updateMany).not.toHaveBeenCalled()
  })

  it("stamps publishedAt on first publish via edit, then preserves it on later edits", async () => {
    const existing = makeRow({ status: "DRAFT", publishedAt: null })
    const first = mockDb({}, { existingRow: existing })
    await updatePublication(
      ADMIN,
      PUB_ID,
      validInput({ status: "PUBLISHED" }),
      first.db,
      clock
    )
    expect(first.publication.updateMany).toHaveBeenCalledWith({
      where: { id: PUB_ID, deletedAt: null, status: "DRAFT" },
      data: expect.objectContaining({ publishedAt: NOW }),
    })

    const originalPublishDate = new Date("2023-05-10T00:00:00.000Z")
    const second = mockDb(
      {},
      {
        existingRow: makeRow({
          status: "PUBLISHED",
          publishedAt: originalPublishDate,
        }),
      }
    )
    const customDate = new Date("2026-12-01T00:00:00.000Z")
    await updatePublication(
      ADMIN,
      PUB_ID,
      validInput({ status: "DRAFT", publishedAt: customDate }),
      second.db,
      clock
    )
    expect(second.publication.updateMany).toHaveBeenCalledWith({
      where: { id: PUB_ID, deletedAt: null, status: "PUBLISHED" },
      data: expect.objectContaining({ publishedAt: originalPublishDate }),
    })
  })
})

describe("listAdminPublications & listPublicPublications", () => {
  it("filters soft-deleted rows, whitelists sort keys, and clamps out-of-range pages", async () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      makeRow({
        id: `22222222-2222-4222-8222-${String(i).padStart(12, "0")}`,
        year: 2020 + i,
      })
    )
    const { db, publication } = mockDb({
      count: vi.fn(async () => 25),
      groupBy: vi.fn(async () => [
        { status: "DRAFT", _count: { _all: 10 } },
        { status: "PUBLISHED", _count: { _all: 15 } },
      ]),
      findMany: vi.fn(async () => rows.slice(10)),
    })
    const page2 = await listAdminPublications(
      ADMIN,
      { page: "2", pageSize: "10", sort: "drop table;--", q: "dengue" },
      db
    )
    expect(page2.query.sortBy).toBe("year")
    expect(page2.result.page).toBe(2)
    expect(page2.outOfRange).toBe(false)
    expect(page2.counts).toEqual({
      ALL: 25,
      DRAFT: 10,
      PUBLISHED: 15,
      ARCHIVED: 0,
    })
    expect(publication.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: expect.objectContaining({
          deletedAt: null,
          OR: expect.arrayContaining([
            { title: { contains: "dengue", mode: "insensitive" } },
          ]),
        }),
      })
    )

    publication.findMany.mockClear()
    const out = await listAdminPublications(
      ADMIN,
      { page: "9", pageSize: "10" },
      db
    )
    expect(out.outOfRange).toBe(true)
    expect(out.result.items).toEqual([])
    expect(publication.findMany).not.toHaveBeenCalled()
  })

  it("public selector only returns PUBLISHED, non-deleted rows", async () => {
    const { db, publication } = mockDb({
      findMany: vi.fn(async () => [
        makeRow({ status: "PUBLISHED", publishedAt: NOW }),
      ]),
    })
    const result = await listPublicPublications(
      { topic: "Dengue Prediction" },
      db
    )
    expect(result).toHaveLength(1)
    expect(publication.findMany).toHaveBeenCalledWith({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        topics: { has: "Dengue Prediction" },
      },
      orderBy: [{ year: "desc" }, { order: "asc" }, { id: "asc" }],
    })
  })

  it("wraps unexpected non-ServiceError failures transparently", async () => {
    const boom = new Error("connection reset")
    const { db } = mockDb(
      {
        updateMany: vi.fn(async () => {
          throw boom
        }),
      },
      { existingRow: makeRow() }
    )
    await expect(
      updatePublication(ADMIN, PUB_ID, validInput(), db, clock)
    ).rejects.toBe(boom)
    expect(ServiceError).toBeDefined()
  })
})
