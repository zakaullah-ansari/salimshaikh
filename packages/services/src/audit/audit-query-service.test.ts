import { describe, expect, it } from "vitest"
import { Prisma, toAuditLogEntry, type AuditLogRow } from "@workspace/db"
import {
  computeAuditFieldChanges,
  extractSnapshotTitle,
  istDayBounds,
  normalizeAuditDiff,
  parseAuditListSearchParams,
  toAuditFilter,
  type Actor,
} from "@workspace/schemas"
import {
  ACHIEVEMENT_ENTITY,
  ARTICLE_ENTITY,
  BLOG_ENTITY,
  CERTIFICATION_ENTITY,
  EDUCATION_ENTITY,
  EXPERIENCE_ENTITY,
  FAQ_ENTITY,
  MEDIA_ENTITY,
  PROFILE_ENTITY,
  PUBLICATION_ENTITY,
  SETTINGS_ENTITY,
  SPECIALIZATION_ENTITY,
  TEACHING_ENTITY,
} from "../../index"
import { ServiceError } from "../errors"
import {
  AUDIT_ENTITY_CATALOG,
  getAuditLogEntryForAdmin,
  listAuditLogs,
  type AuditDbClient,
} from "./audit-query-service"

const ACTOR: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const NOW = new Date("2026-12-07T12:00:00.000Z")
const CORR = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const PUB_ID = "22222222-2222-4222-8222-222222222222"
const GONE_ID = "33333333-3333-4333-8333-333333333333"
const MEDIA_ID = "44444444-4444-4444-8444-444444444444"
const TRASHED_MEDIA_ID = "55555555-5555-4555-8555-555555555555"

let seq = 0
function makeRow(
  overrides: Partial<AuditLogRow> & Pick<AuditLogRow, "action" | "entity">
): AuditLogRow {
  seq += 1
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    actorId: ACTOR.id,
    actorEmail: ACTOR.email,
    entityId: null,
    diff: null,
    correlationId: CORR,
    ip: "127.0.0.1",
    userAgent: "Vitest",
    createdAt: new Date(NOW.getTime() - seq * 1_000),
    ...overrides,
  }
}

function matchesWhere(
  row: AuditLogRow,
  where?: Record<string, unknown>
): boolean {
  if (!where) return true
  if (where.action) {
    if (
      typeof where.action === "object" &&
      where.action !== null &&
      "in" in where.action
    ) {
      if (!(where.action.in as string[]).includes(row.action)) return false
    } else if (row.action !== where.action) return false
  }
  if (where.entity && row.entity !== where.entity) return false
  if (where.actorId && row.actorId !== where.actorId) return false
  if (where.correlationId && row.correlationId !== where.correlationId) {
    return false
  }
  if (
    where.id &&
    typeof where.id === "object" &&
    where.id !== null &&
    "not" in where.id &&
    row.id === where.id.not
  ) {
    return false
  }
  if (where.createdAt && typeof where.createdAt === "object") {
    const range = where.createdAt as { gte?: Date; lte?: Date }
    if (range.gte && row.createdAt < range.gte) return false
    if (range.lte && row.createdAt > range.lte) return false
  }
  if (Array.isArray(where.OR) && where.OR.length > 0) {
    const any = (where.OR as Record<string, unknown>[]).some((clause) => {
      if (clause.entity && clause.entityId) {
        return row.entity === clause.entity && row.entityId === clause.entityId
      }
      return Object.entries(clause).every(([field, cond]) => {
        const value = row[field as keyof AuditLogRow]
        if (
          cond &&
          typeof cond === "object" &&
          "contains" in cond &&
          typeof cond.contains === "string"
        ) {
          return (
            typeof value === "string" &&
            value.toLowerCase().includes(cond.contains.toLowerCase())
          )
        }
        return value === cond
      })
    })
    if (!any) return false
  }
  return true
}

function createFakeDb(options: {
  logs: AuditLogRow[]
  live?: Record<string, Record<string, unknown>[]>
}) {
  const calls = { pageFinds: 0, historyFinds: 0 }
  const sortRows = (
    rows: AuditLogRow[],
    orderBy?: { createdAt?: string; id?: string }[]
  ) => {
    const createdDir = orderBy?.[0]?.createdAt === "asc" ? 1 : -1
    const idDir = orderBy?.[1]?.id === "asc" ? 1 : -1
    return [...rows].sort((a, b) => {
      const dt = (a.createdAt.getTime() - b.createdAt.getTime()) * createdDir
      if (dt !== 0) return dt
      return (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) * idDir
    })
  }

  const auditLog = {
    count: async (args?: { where?: Record<string, unknown> }) =>
      options.logs.filter((row) => matchesWhere(row, args?.where)).length,
    groupBy: async (args: { by: ["action"] | ["entity"] }) => {
      const field = args.by[0]
      const map = new Map<string, number>()
      for (const row of options.logs) {
        const key = row[field]
        map.set(key, (map.get(key) ?? 0) + 1)
      }
      return [...map.entries()].map(([key, count]) => ({
        [field]: key,
        _count: { _all: count },
      }))
    },
    findMany: async (args?: {
      where?: Record<string, unknown>
      select?: Record<string, true>
      orderBy?: { createdAt?: string; id?: string }[]
      skip?: number
      take?: number
    }) => {
      if (args?.select) calls.historyFinds += 1
      else calls.pageFinds += 1
      const filtered = sortRows(
        options.logs.filter((row) => matchesWhere(row, args?.where)),
        args?.orderBy
      )
      const sliced = filtered.slice(
        args?.skip ?? 0,
        args?.take === undefined ? undefined : (args?.skip ?? 0) + args.take
      )
      if (!args?.select) return sliced
      return sliced.map((row) =>
        Object.fromEntries(
          Object.keys(args.select!).map((key) => [
            key,
            row[key as keyof AuditLogRow],
          ])
        )
      )
    },
    findUnique: async ({ where }: { where: { id: string } }) =>
      options.logs.find((row) => row.id === where.id) ?? null,
  }

  const admin = {
    findMany: async () => [
      { id: ACTOR.id, email: ACTOR.email, name: "Dr. Salim G. Shaikh" },
    ],
    findUnique: async ({ where }: { where: { id: string } }) =>
      where.id === ACTOR.id ? { name: "Dr. Salim G. Shaikh" } : null,
  }

  const db: Record<string, unknown> = { auditLog, admin }
  const mediaColumns = new Set([
    "id",
    "key",
    "filename",
    "alt",
    "mime",
    "size",
    "url",
    "width",
    "height",
    "checksum",
    "deletedAt",
    "uploadedById",
    "createdAt",
    "updatedAt",
  ])
  for (const meta of AUDIT_ENTITY_CATALOG) {
    if (!meta.delegate) continue
    const delegate = meta.delegate
    const allowedSelect =
      meta.kind === "media"
        ? mediaColumns
        : meta.kind === "singleton"
          ? new Set([
              "key",
              "status",
              "deletedAt",
              "createdAt",
              "updatedAt",
              ...meta.titleKeys,
              ...meta.subtitleKeys,
            ])
          : new Set([
              "id",
              "status",
              "deletedAt",
              "createdAt",
              "updatedAt",
              ...meta.titleKeys,
              ...meta.subtitleKeys,
            ])
    db[delegate] = {
      findMany: async (args: {
        where: { id?: { in: string[] }; key?: string }
        select?: Record<string, true>
      }) => {
        for (const key of Object.keys(args.select ?? {})) {
          if (!allowedSelect.has(key)) {
            throw new Error(
              `Unknown field \`${key}\` for select statement on ${delegate}`
            )
          }
        }
        const all = options.live?.[delegate] ?? []
        const rows = all.filter((row) => {
          if (args.where.key) return row.key === args.where.key
          if (args.where.id) {
            return args.where.id.in.includes(row.id as string)
          }
          return true
        })
        if (!args.select) return rows
        return rows.map((row) =>
          Object.fromEntries(
            Object.keys(args.select!).map((key) => [key, row[key]])
          )
        )
      },
    }
  }
  return { db: db as unknown as AuditDbClient, calls }
}

describe("audit entity catalog", () => {
  it("stays in lockstep with every service *_ENTITY constant plus Admin", () => {
    const serviceEntities = [
      PROFILE_ENTITY,
      SETTINGS_ENTITY,
      PUBLICATION_ENTITY,
      SPECIALIZATION_ENTITY,
      ARTICLE_ENTITY,
      ACHIEVEMENT_ENTITY,
      BLOG_ENTITY,
      CERTIFICATION_ENTITY,
      TEACHING_ENTITY,
      EDUCATION_ENTITY,
      EXPERIENCE_ENTITY,
      FAQ_ENTITY,
      MEDIA_ENTITY,
      "Admin",
    ].sort()
    expect(AUDIT_ENTITY_CATALOG.map((m) => m.entity).sort()).toEqual(
      serviceEntities
    )
  })
})

describe("audit search params & IST windows", () => {
  it("applies safe defaults and clamps malformed numbers/enums", () => {
    expect(parseAuditListSearchParams({})).toEqual({
      page: 1,
      pageSize: 50,
      action: "ALL",
      entity: "ALL",
      actorId: "ALL",
      range: "all",
      from: "",
      to: "",
      q: "",
    })
    const messy = parseAuditListSearchParams(
      {
        page: ["-9", "2"],
        pageSize: "1000",
        action: "publish",
        entity: "publication",
        actor: "not-a-uuid",
        range: "week",
        q: `  ${"x".repeat(200)}  `,
      },
      {
        knownEntities: ["Publication", "Media"],
        knownActorIds: [ACTOR.id],
      }
    )
    expect(messy.page).toBe(1)
    expect(messy.pageSize).toBe(100)
    expect(messy.action).toBe("PUBLISH")
    expect(messy.entity).toBe("Publication")
    expect(messy.actorId).toBe("ALL")
    expect(messy.range).toBe("all")
    expect(messy.q).toHaveLength(160)

    expect(
      parseAuditListSearchParams({ page: "999999", pageSize: "1" }).page
    ).toBe(10_000)
    expect(parseAuditListSearchParams({ pageSize: "1" }).pageSize).toBe(10)
    expect(
      parseAuditListSearchParams(
        { entity: "Unknown<script>", actorId: GONE_ID },
        { knownEntities: ["Publication"], knownActorIds: [ACTOR.id] }
      )
    ).toMatchObject({ entity: "ALL", actorId: "ALL" })
    expect(
      parseAuditListSearchParams(
        { actor: ACTOR.id },
        { knownActorIds: [ACTOR.id] }
      ).actorId
    ).toBe(ACTOR.id)
  })

  it("computes exact IST calendar bounds and real leap-year validation", () => {
    expect(istDayBounds("2026-12-07")).toEqual({
      fromIso: "2026-12-06T18:30:00.000Z",
      toIso: "2026-12-07T18:29:59.999Z",
    })
    expect(istDayBounds("2024-02-29")).not.toBeNull()
    for (const bad of [
      "2025-02-29",
      "2026-02-30",
      "2026-13-01",
      "2026-00-10",
      "1969-12-31",
      "2101-01-01",
      "2026-12-07T00:00:00Z",
      "+2026-12-07",
    ]) {
      expect(istDayBounds(bad), bad).toBeNull()
    }

    const swapped = parseAuditListSearchParams({
      range: "custom",
      from: "2026-12-08",
      to: "2026-12-07",
    })
    expect(swapped).toMatchObject({
      range: "custom",
      from: "2026-12-07",
      to: "2026-12-08",
    })
    const filter = toAuditFilter(
      parseAuditListSearchParams({
        range: "custom",
        from: "2026-12-07",
        to: "2026-12-07",
      }),
      NOW
    )
    expect(filter.from).toBe("2026-12-06T18:30:00.000Z")
    expect(filter.to).toBe("2026-12-07T18:29:59.999Z")

    const openEnded = toAuditFilter(
      parseAuditListSearchParams({ range: "custom", from: "2026-12-07" }),
      NOW
    )
    expect(openEnded.from).toBe("2026-12-06T18:30:00.000Z")
    expect(openEnded.to).toBeUndefined()

    expect(
      parseAuditListSearchParams({
        range: "custom",
        from: "2026-02-30",
      }).range
    ).toBe("all")
  })

  it("uses injected clock for rolling ranges; explicit valid dates select custom", () => {
    for (const [range, ms] of [
      ["24h", 24 * 3_600_000],
      ["7d", 7 * 24 * 3_600_000],
      ["30d", 30 * 24 * 3_600_000],
    ] as const) {
      const filter = toAuditFilter(
        parseAuditListSearchParams({
          range,
          from: "not-a-date",
          to: "",
        }),
        NOW
      )
      expect(filter.from).toBe(new Date(NOW.getTime() - ms).toISOString())
      expect(filter.to).toBeUndefined()
    }
    const implicitCustom = parseAuditListSearchParams({
      from: "2026-12-07",
    })
    expect(implicitCustom).toMatchObject({
      range: "custom",
      from: "2026-12-07",
      to: "",
    })
    const all = toAuditFilter(parseAuditListSearchParams({}), NOW)
    expect(all.from).toBeUndefined()
    expect(all.to).toBeUndefined()
  })
})

describe("tolerant diff normalization & change summary", () => {
  it("never throws on Prisma JsonNull/DbNull sentinels or legacy JSON shapes", () => {
    for (const value of [
      null,
      Prisma.JsonNull,
      Prisma.DbNull,
      [],
      "string",
      {},
      { before: null, after: null },
      { before: [1, 2], after: "bad" },
    ]) {
      expect(normalizeAuditDiff(value)).toBeNull()
      const row = toAuditLogEntry(
        makeRow({
          action: "LOGIN",
          entity: "Admin",
          diff: value as never,
        })
      )
      expect(row.diff).toBeNull()
    }
    expect(
      toAuditLogEntry(
        makeRow({
          action: "CREATE",
          entity: "Publication",
          diff: { after: { title: "Dengue paper" } } as never,
        })
      ).diff
    ).toEqual({ before: null, after: { title: "Dengue paper" } })
  })

  it("compacts create/delete/update field changes ignoring volatile updatedAt", () => {
    expect(
      computeAuditFieldChanges({
        before: null,
        after: { title: "A", status: "DRAFT" },
      })
    ).toEqual({ mode: "create", changed: ["title", "status"], unchanged: [] })
    expect(
      computeAuditFieldChanges({ before: { title: "A" }, after: null }).mode
    ).toBe("delete")
    expect(
      computeAuditFieldChanges({
        before: {
          title: "A",
          meta: { b: 2, a: 1 },
          tags: ["x", "y"],
          updatedAt: "2026-12-06T00:00:00.000Z",
        },
        after: {
          title: "B",
          meta: { a: 1, b: 2 },
          tags: ["y", "x"],
          updatedAt: "2026-12-07T00:00:00.000Z",
        },
      })
    ).toEqual({
      mode: "update",
      changed: ["title", "tags"],
      unchanged: ["meta", "updatedAt"],
    })
  })

  it("extracts per-entity human titles", () => {
    expect(
      extractSnapshotTitle("Education", {
        degree: "Ph.D.",
        institution: "IIT Bombay",
      })
    ).toEqual({ title: "Ph.D.", subtitle: "IIT Bombay" })
    expect(
      extractSnapshotTitle("Experience", {
        role: "Professor & Head",
        organization: "AIKTC",
      })
    ).toEqual({ title: "Professor & Head", subtitle: "AIKTC" })
    expect(
      extractSnapshotTitle("Media", { filename: "cv.pdf", alt: "Salim CV" })
    ).toEqual({ title: "cv.pdf", subtitle: "Salim CV" })
    expect(extractSnapshotTitle("Settings", {})).toEqual({
      title: "SEO & settings",
      subtitle: null,
    })
    expect(
      extractSnapshotTitle("Faq", {
        question: "Do you supervise Ph.D. scholars?",
      }).title
    ).toBe("Do you supervise Ph.D. scholars?")
  })
})

describe("listAuditLogs", () => {
  const logs: AuditLogRow[] = [
    makeRow({ action: "LOGIN", entity: "Admin", entityId: ACTOR.id }),
    makeRow({
      action: "CREATE",
      entity: "Publication",
      entityId: PUB_ID,
      diff: {
        before: null,
        after: {
          title: "Dengue severity ML",
          status: "DRAFT",
          secretNote: "x",
        },
      },
    }),
    makeRow({
      action: "PUBLISH",
      entity: "Publication",
      entityId: PUB_ID,
      diff: {
        before: { id: PUB_ID, status: "DRAFT" },
        after: { id: PUB_ID, status: "PUBLISHED" },
      },
    }),
    makeRow({
      action: "CREATE",
      entity: "Publication",
      entityId: GONE_ID,
      diff: { before: null, after: { title: "Deleted healthcare paper" } },
    }),
    makeRow({
      action: "PUBLISH",
      entity: "Publication",
      entityId: GONE_ID,
      diff: {
        before: { id: GONE_ID, status: "DRAFT" },
        after: { id: GONE_ID, status: "PUBLISHED" },
      },
    }),
    makeRow({
      action: "DELETE",
      entity: "Publication",
      entityId: GONE_ID,
      diff: {
        before: { title: "Deleted healthcare paper", status: "ARCHIVED" },
        after: null,
      },
    }),
    makeRow({
      action: "REORDER",
      entity: "Faq",
      diff: {
        before: null,
        after: {
          order: [
            { id: PUB_ID, order: 0 },
            { id: GONE_ID, order: 1 },
          ],
        },
      },
    }),
    makeRow({
      action: "ARCHIVE",
      entity: "Publication",
      diff: {
        before: { ids: [PUB_ID, GONE_ID], transition: "ARCHIVE" },
        after: { changedCount: 2, ids: [PUB_ID, GONE_ID] },
      },
    }),
    makeRow({
      action: "UPLOAD",
      entity: "Media",
      entityId: MEDIA_ID,
      diff: {
        before: null,
        after: { filename: "portrait & cv.png", alt: "Portrait" },
      },
    }),
    makeRow({
      action: "ARCHIVE",
      entity: "Media",
      entityId: TRASHED_MEDIA_ID,
      diff: {
        before: { deletedAt: null },
        after: { deletedAt: "2026-12-07T10:00:00.000Z" },
      },
    }),
    makeRow({
      action: "UPDATE",
      entity: "Settings",
      entityId: "default",
      diff: {
        before: { seoTitle: "Old" },
        after: { seoTitle: "Dr. Salim G. Shaikh — CSE (AIML)" },
      },
    }),
    makeRow({
      action: "CREATE",
      entity: "Profile",
      entityId: "default",
      diff: {
        before: null,
        after: { name: "Dr. Salim G. Shaikh", title: "Professor & Head" },
      },
    }),
    makeRow({
      action: "LOGIN_FAILED",
      entity: "Admin",
      actorId: null,
      actorEmail: null,
      diff: { before: null, after: { emailHash: "[redacted]" } },
    }),
    makeRow({
      action: "UPDATE",
      entity: "Webinar",
      entityId: "custom-slug",
      diff: {
        before: { title: "Old talk" },
        after: { title: "AI in healthcare" },
      },
    }),
  ]

  const live = {
    publication: [
      {
        id: PUB_ID,
        title: "Dengue severity ML (live)",
        slug: "dengue-ml",
        status: "PUBLISHED",
      },
    ],
    media: [
      {
        id: MEDIA_ID,
        filename: "portrait & cv.png",
        alt: "Portrait",
        mime: "image/png",
        deletedAt: null,
      },
      {
        id: TRASHED_MEDIA_ID,
        filename: "old-cv.pdf",
        alt: "Old CV",
        mime: "application/pdf",
        deletedAt: new Date("2026-12-07T10:00:00.000Z"),
      },
    ],
    profile: [
      {
        key: "default",
        name: "Dr. Salim G. Shaikh",
        title: "Professor & Head, CSE (AIML)",
        status: "PUBLISHED",
      },
    ],
    settings: [],
  }

  it("requires an ADMIN actor", async () => {
    const { db } = createFakeDb({ logs: [] })
    await expect(listAuditLogs(null, {}, db)).rejects.toThrow(ServiceError)
    await expect(
      listAuditLogs({ ...ACTOR, role: "VIEWER" as never }, {}, db)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("resolves live/historical titles, safe links, counts, and omits heavy fields", async () => {
    const { db } = createFakeDb({ logs, live })
    const out = await listAuditLogs(ACTOR, { pageSize: "20" }, db, NOW)
    expect(out.result.total).toBe(logs.length)
    expect(out.outOfRange).toBe(false)
    expect(out.counts.total).toBe(logs.length)
    expect(out.counts.byAction.PUBLISH).toBe(2)
    expect(out.counts.byAction.UPLOAD).toBe(1)
    expect(out.counts.byAction.LOGOUT).toBe(0)
    expect(out.options.entities.find((e) => e.value === "Publication")).toEqual(
      {
        value: "Publication",
        label: "Publication",
        count: 6,
      }
    )
    expect(out.options.entities.find((e) => e.value === "Webinar")?.count).toBe(
      1
    )
    expect(out.options.entities.find((e) => e.value === "Blog")?.count).toBe(0)

    const byActionEntity = (action: string, entityId?: string | null) =>
      out.result.items.find(
        (item) =>
          item.action === action &&
          (entityId === undefined || item.entityId === entityId)
      )!

    const publishedLive = byActionEntity("PUBLISH", PUB_ID)
    expect(publishedLive.title).toBe("Dengue severity ML (live)")
    expect(publishedLive.target).toEqual({
      href: `/admin/publications/${PUB_ID}/edit`,
      state: "exists",
      status: "PUBLISHED",
    })
    expect(publishedLive.changedFields).toEqual(["status"])
    expect("diff" in publishedLive).toBe(false)
    expect("ip" in publishedLive).toBe(false)
    expect("userAgent" in publishedLive).toBe(false)

    const publishedGone = byActionEntity("PUBLISH", GONE_ID)
    expect(publishedGone.title).toBe("Deleted healthcare paper")
    expect(publishedGone.target).toEqual({
      href: null,
      state: "deleted",
      status: null,
    })
    expect(byActionEntity("DELETE", GONE_ID).target.href).toBeNull()
    expect(byActionEntity("DELETE", GONE_ID).title).toBe(
      "Deleted healthcare paper"
    )

    expect(byActionEntity("REORDER")).toMatchObject({
      title: "FAQs order",
      subtitle: "2 items reordered",
      target: { href: "/admin/faqs", state: "module", status: null },
    })
    expect(byActionEntity("ARCHIVE", null)).toMatchObject({
      title: "2 publications",
      subtitle: "Bulk status change",
      target: { href: "/admin/publications", state: "module", status: null },
    })

    const activeMediaQs = new URLSearchParams({
      q: "portrait & cv.png",
    }).toString()
    const trashedMediaQs = new URLSearchParams({
      view: "trash",
      q: "old-cv.pdf",
    }).toString()
    expect(byActionEntity("UPLOAD", MEDIA_ID).target).toEqual({
      href: `/admin/media?${activeMediaQs}`,
      state: "exists",
      status: null,
    })
    expect(byActionEntity("ARCHIVE", TRASHED_MEDIA_ID)).toMatchObject({
      title: "old-cv.pdf",
      target: {
        href: `/admin/media?${trashedMediaQs}`,
        state: "trashed",
        status: null,
      },
    })

    expect(byActionEntity("CREATE", "default")).toMatchObject({
      title: "Dr. Salim G. Shaikh",
      target: {
        href: "/admin/profile",
        state: "exists",
        status: "PUBLISHED",
      },
    })
    expect(byActionEntity("UPDATE", "default")).toMatchObject({
      title: "Dr. Salim G. Shaikh — CSE (AIML)",
      target: { href: null, state: "unsaved", status: null },
    })

    const failed = byActionEntity("LOGIN_FAILED", null)
    expect(failed.title).toBe("Failed sign-in attempt")
    expect(failed.actorEmail).toBeNull()
    expect(failed.target.state).toBe("none")

    const forward = out.result.items.find((i) => i.entity === "Webinar")!
    expect(forward).toMatchObject({
      entityLabel: "Webinar",
      title: "AI in healthcare",
      target: { href: null, state: "none", status: null },
    })
  })

  it("filters by action/entity/actor/date and searches plain columns only", async () => {
    const { db } = createFakeDb({ logs, live })
    const pubOnly = await listAuditLogs(
      ACTOR,
      { entity: "publication", action: "publish" },
      db,
      NOW
    )
    expect(pubOnly.result.total).toBe(2)
    expect(
      pubOnly.result.items.every(
        (i) => i.entity === "Publication" && i.action === "PUBLISH"
      )
    ).toBe(true)

    const byCorr = await listAuditLogs(ACTOR, { q: CORR.slice(0, 13) }, db, NOW)
    expect(byCorr.result.total).toBe(logs.length)

    // 'secretNote' word appears only inside diff JSON, never in plain columns.
    const noJsonScan = await listAuditLogs(ACTOR, { q: "secretNote" }, db, NOW)
    expect(noJsonScan.result.total).toBe(0)

    const byEmail = await listAuditLogs(ACTOR, { q: "ADMIN@example" }, db, NOW)
    expect(byEmail.result.total).toBe(logs.length - 1)

    const futureWindow = await listAuditLogs(
      ACTOR,
      { range: "custom", from: "2026-12-08" },
      db,
      NOW
    )
    expect(futureWindow.result.total).toBe(0)
    const todayWindow = await listAuditLogs(
      ACTOR,
      { range: "custom", from: "2026-12-07", to: "2026-12-07" },
      db,
      NOW
    )
    expect(todayWindow.result.total).toBe(logs.length)
  })

  it("paginates deterministically and skips row fetch when out of range", async () => {
    const { db, calls } = createFakeDb({ logs, live })
    const page1 = await listAuditLogs(ACTOR, { pageSize: "10" }, db, NOW)
    const page2 = await listAuditLogs(
      ACTOR,
      { pageSize: "10", page: "2" },
      db,
      NOW
    )
    expect(page1.result.items).toHaveLength(10)
    expect(page2.result.items).toHaveLength(logs.length - 10)
    const ids = new Set(page1.result.items.map((i) => i.id))
    expect(page2.result.items.some((i) => ids.has(i.id))).toBe(false)

    const before = calls.pageFinds
    const out = await listAuditLogs(
      ACTOR,
      { pageSize: "10", page: "99" },
      db,
      NOW
    )
    expect(out.outOfRange).toBe(true)
    expect(out.result.items).toEqual([])
    expect(out.result.total).toBe(logs.length)
    expect(calls.pageFinds).toBe(before)
  })
})

describe("getAuditLogEntryForAdmin", () => {
  it("returns null for missing IDs and rejects unauthenticated reads", async () => {
    const { db } = createFakeDb({ logs: [] })
    await expect(getAuditLogEntryForAdmin(null, PUB_ID, db)).rejects.toThrow(
      ServiceError
    )
    await expect(
      getAuditLogEntryForAdmin(ACTOR, PUB_ID, db)
    ).resolves.toBeNull()
    await expect(
      getAuditLogEntryForAdmin(ACTOR, "not-a-uuid", db)
    ).rejects.toThrow()
  })

  it("re-redacts legacy secrets on read, groups correlation siblings, and resolves bulk items", async () => {
    const target = makeRow({
      action: "UPDATE",
      entity: "Publication",
      entityId: PUB_ID,
      correlationId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      diff: {
        before: {
          title: "Old title",
          status: "DRAFT",
          passwordHash: "$argon2id$raw",
          nested: { sessionToken: "raw-session", keep: 1 },
        },
        after: {
          title: "New title",
          status: "DRAFT",
          passwordHash: "$argon2id$raw2",
          nested: { sessionToken: "raw-session-2", keep: 1 },
        },
      },
    })
    const otherCorr = makeRow({
      action: "LOGIN",
      entity: "Admin",
      correlationId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    })
    const siblings = Array.from({ length: 12 }, (_, i) =>
      makeRow({
        action: i % 2 === 0 ? "UPDATE" : "PUBLISH",
        entity: "Publication",
        entityId: PUB_ID,
        correlationId: target.correlationId,
        createdAt: new Date(NOW.getTime() - (20 - i) * 60_000),
      })
    )
    const bulk = makeRow({
      action: "ARCHIVE",
      entity: "Publication",
      correlationId: target.correlationId,
      diff: {
        before: { ids: [PUB_ID, GONE_ID], transition: "ARCHIVE" },
        after: { changedCount: 2, ids: [PUB_ID, GONE_ID] },
      },
    })
    const { db } = createFakeDb({
      logs: [target, otherCorr, ...siblings, bulk],
      live: {
        publication: [{ id: PUB_ID, title: "New title", status: "DRAFT" }],
      },
    })

    const detail = await getAuditLogEntryForAdmin(ACTOR, target.id, db)
    expect(detail).not.toBeNull()
    expect(detail!.actorName).toBe("Dr. Salim G. Shaikh")
    expect(detail!.ip).toBe("127.0.0.1")
    // Redaction happens before comparison: secret-only edits stay "[redacted]".
    expect(detail!.changedFields).toEqual(["title"])
    expect(detail!.unchangedFields).toEqual([
      "status",
      "passwordHash",
      "nested",
    ])
    expect(detail!.diff?.after?.passwordHash).toBe("[redacted]")
    expect(detail!.diff?.after?.nested).toEqual({
      sessionToken: "[redacted]",
      keep: 1,
    })
    expect(JSON.stringify(detail)).not.toContain("raw-session")
    expect(JSON.stringify(detail)).not.toContain("$argon2id$")
    expect(detail!.related).toHaveLength(10)
    expect(
      detail!.related.every(
        (r) => r.correlationId === target.correlationId && r.id !== target.id
      )
    ).toBe(true)
    const relatedTimes = detail!.related.map((r) => r.createdAt)
    expect([...relatedTimes].sort()).toEqual(relatedTimes)

    const bulkDetail = await getAuditLogEntryForAdmin(ACTOR, bulk.id, db)
    expect(bulkDetail!.affectedItems).toEqual([
      {
        id: PUB_ID,
        title: "New title",
        href: `/admin/publications/${PUB_ID}/edit`,
        exists: true,
      },
      {
        id: GONE_ID,
        title: `${GONE_ID.slice(0, 8)}…`,
        href: null,
        exists: false,
      },
    ])
  })
})
