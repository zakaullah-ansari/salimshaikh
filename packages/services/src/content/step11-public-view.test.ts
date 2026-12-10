import { describe, expect, it, vi } from "vitest"
import { buildSeedPlan } from "@workspace/db/seed-plan"
import type {
  Profile,
  Publication as PublicationRecord,
} from "@workspace/schemas"
import * as baseline from "../../../../apps/web/data/profile"
import {
  BASELINE_PROFILE_VIEW,
  createBaselineHome,
  deriveAcademicStats,
  deriveMonogram,
  derivePublicationFilters,
  formatDegreeTrail,
  formatDoctorateBadge,
  formatEducationYearRange,
  formatMonthYear,
  formatPublicationBadge,
  mapPublicationRecord,
  mergePublicHome,
  safeMediaUrl,
  scholarTitleSearchUrl,
  serializeRowDates,
  splitBioParagraphs,
  type HomeSnapshotInput,
  type IsoSerialized,
} from "../../../../apps/web/lib/public/view-model"
import {
  buildPersonJsonLd,
  buildPublicMetadata,
  serializeJsonLd,
} from "../../../../apps/web/lib/public/seo"

const BUILD_PHASE = "phase-production-build"

vi.mock("server-only", () => ({}))
vi.mock("next/constants", () => ({ PHASE_PRODUCTION_BUILD: BUILD_PHASE }))
vi.mock("next/cache", () => ({
  unstable_cache: <TArgs extends unknown[], TResult>(
    fn: (...args: TArgs) => Promise<TResult>
  ) => fn,
}))

import {
  canQueryPublicDatabase,
  getPublicHome,
  isLiveDatabaseUrl,
  loadHomeSnapshotUncached,
  logPublicFallback,
  toPublicImage,
  toPublicMediaRef,
  toPublicResumeUrl,
  type PublicReadDb,
} from "../../../../apps/web/lib/public/queries"

const T0 = new Date("2026-11-01T08:00:00.000Z")
const T1 = new Date("2026-12-01T10:30:00.000Z")
const R2_BASE = "https://media.example.com/portfolio"

function rawRow(
  data: Record<string, unknown>,
  index = 0,
  options: { singleton?: boolean } = {}
): Record<string, unknown> {
  return {
    ...(options.singleton
      ? { key: "default" }
      : {
          id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(index + 1).padStart(12, "0")}`,
        }),
    order: index + 1,
    createdAt: T0,
    updatedAt: T1,
    deletedAt: null,
    ...data,
  }
}

interface FakeDbOptions {
  omitPublishedProfile?: boolean
  draftPublicationOnly?: boolean
  trashedFaqOnly?: boolean
  mediaRows?: Record<string, unknown>[]
  profileOverrides?: Record<string, unknown>
  settingsOverrides?: Record<string, unknown>
  fail?: boolean
}

function createPublicFakeDb(options: FakeDbOptions = {}) {
  const plan = buildSeedPlan(baseline, { siteUrl: "https://salim.example/" })
  const mediaRows = options.mediaRows ?? []
  const mediaById = new Map(mediaRows.map((row) => [String(row.id), row]))

  const profileRow = rawRow(
    {
      ...plan.profile,
      ...options.profileOverrides,
      title: plan.profile.title,
      location: plan.profile.location || null,
      socials: plan.profile.socials,
    },
    0,
    { singleton: true }
  )
  const settingsRow = rawRow(
    {
      ...plan.settings,
      ...options.settingsOverrides,
      status: "PUBLISHED",
    },
    1,
    { singleton: true }
  )

  const pubRows = options.draftPublicationOnly
    ? plan.publications.map((p, i) =>
        rawRow({ ...p.input, status: "DRAFT" }, i + 10)
      )
    : plan.publications.map((p, i) => rawRow(p.input, i + 10))
  const specRows = plan.specializations.map((s, i) => rawRow(s.input, i + 20))
  const teachingRows = plan.teaching.map((t, i) => rawRow(t.input, i + 30))
  const eduRows = plan.education.map((e, i) => rawRow(e.input, i + 40))
  const faqRows = options.trashedFaqOnly
    ? [
        rawRow(
          {
            ...plan.faqs[0]!.input,
            status: "PUBLISHED",
            deletedAt: new Date("2026-11-15T00:00:00.000Z"),
          },
          50
        ),
      ]
    : plan.faqs.map((f, i) => rawRow(f.input, i + 50))

  const maybeFail = () => {
    if (options.fail) {
      throw Object.assign(new Error("connect ECONNREFUSED secret-url"), {
        code: "P1001",
      })
    }
  }
  const collection = (rows: Record<string, unknown>[]) => ({
    findMany: vi.fn(async () => {
      maybeFail()
      return rows.filter((r) => r.status === "PUBLISHED" && !r.deletedAt)
    }),
    count: vi.fn(async () => {
      maybeFail()
      return rows.length
    }),
    findFirst: vi.fn(async () => null),
    findUnique: vi.fn(async () => null),
    findManyByIds: vi.fn(async () => []),
  })

  const db = {
    profile: {
      findFirst: vi.fn(async () => {
        maybeFail()
        if (options.omitPublishedProfile) return null
        const resume = profileRow.resumeMediaId
          ? (mediaById.get(String(profileRow.resumeMediaId)) ?? null)
          : null
        return { ...profileRow, resume }
      }),
      count: async () => (options.omitPublishedProfile ? 0 : 1),
    },
    settings: {
      findFirst: vi.fn(async () => {
        maybeFail()
        return settingsRow
      }),
      count: async () => 1,
    },
    publication: collection(pubRows),
    specialization: collection(specRows),
    teaching: collection(teachingRows),
    education: collection(eduRows),
    faq: collection(faqRows),
    article: collection([]),
    blog: collection([]),
    achievement: collection([]),
    certification: collection([]),
    experience: collection([]),
    media: {
      findFirst: vi.fn(async ({ where }: { where: { id: string } }) => {
        maybeFail()
        const row = mediaById.get(where.id)
        return row && !row.deletedAt ? { ...row } : null
      }),
    },
  }
  return { db: db as unknown as PublicReadDb, raw: db, plan }
}

function emptySnapshot(): HomeSnapshotInput {
  return {
    profile: { record: null, avatar: null },
    settings: { record: null, ogImage: null },
    publications: { rows: [], totalRows: 0 },
    specializations: { rows: [], totalRows: 0 },
    teaching: { rows: [], totalRows: 0 },
    education: { rows: [], totalRows: 0 },
    faqs: { rows: [], totalRows: 0 },
  }
}

describe("Step 11 baseline parity & derived formatters", () => {
  it("preserves every verified baseline label used by hero/about/publications", () => {
    const home = createBaselineHome("https://salim.example/")
    expect(home.source).toBe("baseline")
    expect(home.profile.monogram).toBe("SS")
    expect(home.profile.roleShort).toBe("HoD")
    expect(home.profile.locality).toBe("New Panvel, India")
    expect(home.stats.map((s) => `${s.value} ${s.label}`)).toContain(
      "03 Computing Degrees"
    )
    expect(formatDegreeTrail(home.education)).toBe(
      "Ph.D. Amity Jaipur (2024) · M.E. SPPU · B.E. BAMU"
    )
    expect(formatEducationYearRange(home.education)).toBe("2007 – 2024")
    expect(formatDoctorateBadge(home.education)).toEqual({
      title: "Ph.D. in CSE",
      subtitle: "Amity Jaipur · May 2024",
    })
    expect(formatPublicationBadge(home.publications)).toEqual({
      title: "Dengue Prediction",
      subtitle: "Elsevier BSPC · 2023",
    })
    expect(formatMonthYear("16th May 2024", "2024")).toBe("May 2024")
    expect(formatMonthYear(undefined, "2013")).toBe("2013")
    expect(home.publicationFilters).toEqual(baseline.publicationFilters)
  })

  it("derives monograms, paragraph splits, and truthful live stats without vanity metrics", () => {
    expect(deriveMonogram("Dr. Salim G. Shaikh")).toBe("SS")
    expect(deriveMonogram("Prof. Ada Lovelace")).toBe("AL")
    expect(splitBioParagraphs("First para.\n\nSecond para.\n")).toEqual([
      "First para.",
      "Second para.",
    ])
    const stats = deriveAcademicStats(
      [
        {
          id: "d1",
          degree: "Ph.D.",
          field: "Computer Science & Engineering",
          institution: "Amity University, Jaipur",
          year: "2024",
          isDoctorate: true,
        },
      ],
      [],
      []
    )
    expect(stats).toHaveLength(2)
    expect(stats.some((s) => s.value === "00")).toBe(false)
    expect(JSON.stringify(stats)).not.toMatch(/h-index|citation/i)
  })
})

describe("Step 11 loadHomeSnapshotUncached + mergePublicHome", () => {
  it("returns identical ISO-string DTO shapes before and after JSON cache round-trip", async () => {
    const { db } = createPublicFakeDb()
    const snapshot = await loadHomeSnapshotUncached(db, {
      R2_PUBLIC_URL: R2_BASE,
    })
    const roundTripped = JSON.parse(
      JSON.stringify(snapshot)
    ) as HomeSnapshotInput
    expect(roundTripped).toEqual(snapshot)

    expect(typeof snapshot.profile.record?.createdAt).toBe("string")
    expect(typeof snapshot.profile.record?.updatedAt).toBe("string")
    for (const pub of snapshot.publications.rows) {
      expect(typeof pub.createdAt).toBe("string")
      expect(pub.publishedAt).toBeNull()
    }

    const missView = mergePublicHome(snapshot)
    const hitView = mergePublicHome(roundTripped)
    expect(hitView).toEqual(missView)
    expect(missView.source).toBe("database")
    expect(missView.profile.name).toBe(baseline.profile.name)
    expect(missView.publications).toHaveLength(4)
    expect(missView.researchAreas).toHaveLength(6)
    expect(missView.courses).toHaveLength(8)
    expect(missView.education).toHaveLength(3)
    expect(missView.faqs).toHaveLength(5)
    // DB-backed FAQ uses UUID keys; first accordion item opens by that id.
    expect(missView.faqs[0]?.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(missView.updatedAt).toBe(T1.toISOString())
    expect(missView.seo.siteUrl).toBe("https://salim.example")
  })

  it("falls back per collection only while a table has zero rows of any status", async () => {
    const empty = mergePublicHome(emptySnapshot())
    expect(empty.source).toBe("baseline")
    expect(empty.publications).toHaveLength(4)

    const { db: draftDb } = createPublicFakeDb({
      omitPublishedProfile: true,
      draftPublicationOnly: true,
    })
    const snapshot = await loadHomeSnapshotUncached(draftDb)
    const merged = mergePublicHome(snapshot)
    // Draft exists → admin owns publications; zero live pubs shown, never static 4.
    expect(merged.publications).toEqual([])
    expect(merged.publicationFilters).toEqual([
      { value: "all", label: "All Publications" },
    ])
    // Untouched tables still show verified baseline until seeded/managed.
    expect(merged.courses).toHaveLength(8)
    expect(merged.profile.name).toBe(BASELINE_PROFILE_VIEW.name)
    expect(
      merged.stats.find((s) => /Selected Publications/.test(s.label))
    ).toBeUndefined()
    expect(formatPublicationBadge(merged.publications)).toBeNull()
  })

  it("does not resurrect soft-deleted FAQs from static data", async () => {
    const { db } = createPublicFakeDb({
      omitPublishedProfile: true,
      trashedFaqOnly: true,
    })
    const snapshot = await loadHomeSnapshotUncached(db)
    expect(snapshot.faqs.totalRows).toBe(1)
    expect(mergePublicHome(snapshot).faqs).toEqual([])
  })

  it("maps admin profile edits: name/monogram/roleShort/locality/socials without re-inventing LinkedIn", () => {
    const snapshot = emptySnapshot()
    const edited = serializeRowDates({
      key: "default",
      name: "Dr. Salim G. Shaikh",
      title: "Professor",
      department: baseline.profile.department,
      departmentShort: baseline.profile.departmentShort,
      institution: baseline.profile.institution,
      institutionShort: "AIKTC",
      affiliation: "",
      location: "Panvel, Navi Mumbai, India",
      statusLabel: "Available for doctoral supervision",
      heroLine1: "Custom line one",
      heroLine2: "Custom line two",
      heroSummary: "Custom summary",
      tagline: baseline.profile.tagline,
      introduction: "Custom intro",
      bio: "Paragraph A.\n\nParagraph B.",
      collaborationNote: "Custom collaboration note.",
      email: "salim@example.edu",
      avatarMediaId: null,
      resumeMediaId: null,
      resumeUrl: null,
      socials: [
        {
          platform: "scholar",
          label: "Google Scholar",
          href: "https://scholar.google.com/citations?user=Verified123",
          description: "Verified canonical record",
        },
      ],
      almaMaters: [],
      affiliationStrip: [],
      researchWorkflow: [],
      processStandards: [],
      status: "PUBLISHED",
      order: 1,
      createdAt: T0.toISOString(),
      updatedAt: T1.toISOString(),
      deletedAt: null,
    } satisfies IsoSerialized<Profile>)
    snapshot.profile.record = edited

    const home = mergePublicHome(snapshot)
    expect(home.profile.role).toBe("Professor")
    expect(home.profile.roleShort).toBe("Professor")
    expect(home.profile.locality).toBe("Panvel, India")
    expect(home.profile.bio).toEqual(["Paragraph A.", "Paragraph B."])
    expect(home.profile.email).toBe("salim@example.edu")
    expect(home.linkedInLink).toBeNull()
    expect(home.scholarLink.href).toContain("citations?user=Verified123")
    // Intentionally empty arrays fall back to verified blocks so hero/methodology stay populated.
    expect(home.almaMaters).toHaveLength(baseline.almaMaters.length)
  })
})

describe("Step 11 media, resume & outbound URL gating", () => {
  it("rebuilds avatar/OG/resume URLs from current R2_PUBLIC_URL and blocks trashed/wrong-MIME/insecure media", async () => {
    const avatarId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
    const pdfId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
    const ogId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
    const trashedId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
    const mediaRows = [
      rawRow({
        id: avatarId,
        key: "uploads/2026/avatar photo.png",
        filename: "avatar.png",
        mime: "image/png",
        size: 1000,
        url: "https://old-cdn.example.com/uploads/2026/avatar%20photo.png",
        alt: "  ",
        width: 600,
        height: 600,
      }),
      rawRow({
        id: pdfId,
        key: "uploads/2026/Salim CV.pdf",
        filename: "cv.pdf",
        mime: "application/pdf",
        size: 2000,
        url: "https://old-cdn.example.com/uploads/2026/Salim%20CV.pdf",
        alt: "CV",
      }),
      rawRow({
        id: ogId,
        key: "uploads/2026/og.png",
        filename: "og.png",
        mime: "image/png",
        size: 3000,
        url: "https://old-cdn.example.com/uploads/2026/og.png",
        alt: "Portfolio social card",
        width: 1200,
        height: 630,
      }),
      rawRow({
        id: trashedId,
        key: "uploads/2026/old.png",
        filename: "old.png",
        mime: "image/png",
        size: 100,
        url: "https://old-cdn.example.com/uploads/2026/old.png",
        alt: "Old",
        deletedAt: new Date("2026-11-20T00:00:00.000Z"),
      }),
    ]
    const { db } = createPublicFakeDb({
      mediaRows,
      profileOverrides: { avatarMediaId: avatarId, resumeMediaId: pdfId },
      settingsOverrides: { ogImageMediaId: ogId },
    })

    const snapshot = await loadHomeSnapshotUncached(db, {
      R2_PUBLIC_URL: R2_BASE,
    })
    expect(snapshot.profile.avatar).toEqual({
      url: `${R2_BASE}/uploads/2026/avatar%20photo.png`,
      alt: `${baseline.profile.name} portrait`,
      width: 600,
      height: 600,
    })
    expect(snapshot.profile.record?.resumeUrl).toBe(
      `${R2_BASE}/uploads/2026/Salim%20CV.pdf`
    )
    expect(snapshot.settings.ogImage?.url).toBe(
      `${R2_BASE}/uploads/2026/og.png`
    )

    // PDF can never become an avatar/OG image; trashed media never resolves.
    expect(toPublicImage(mediaRows[1] as never, R2_BASE, "fallback")).toBeNull()
    expect(toPublicImage(mediaRows[3] as never, R2_BASE, "fallback")).toBeNull()
    expect(
      toPublicMediaRef(mediaRows[1] as never, R2_BASE, "certificate")?.mime
    ).toBe("application/pdf")
    expect(
      toPublicMediaRef(mediaRows[1] as never, R2_BASE, "cover", false)
    ).toBeNull()
    expect(
      toPublicResumeUrl(mediaRows[1] as never, "http://insecure.example.com")
    ).toBe("https://old-cdn.example.com/uploads/2026/Salim%20CV.pdf")
    expect(safeMediaUrl("http://insecure.example.com/a.png")).toBeNull()
    expect(safeMediaUrl("http://127.0.0.1:18787/a.png")).toBe(
      "http://127.0.0.1:18787/a.png"
    )
  })

  it("labels DOI / publisher / Scholar links truthfully and rejects non-https URLs", () => {
    const basePub: IsoSerialized<PublicationRecord> = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      slug: "example-paper",
      title: "A Verified Paper",
      venue: "Journal of Examples",
      publisher: "Example Press",
      type: "JOURNAL",
      year: 2025,
      authors: [],
      topics: ["Federated Learning"],
      abstract: null,
      doi: "10.1000/xyz.123",
      url: "http://insecure.example.org/paper",
      scholarUrl: null,
      isReview: false,
      publishedAt: null,
      status: "PUBLISHED",
      order: 1,
      createdAt: T0.toISOString(),
      updatedAt: T1.toISOString(),
      deletedAt: null,
    }

    const doiMapped = mapPublicationRecord(basePub)
    expect(doiMapped.scholarUrl).toBe("https://doi.org/10.1000/xyz.123")
    expect(doiMapped.recordLabel).toBe("Open DOI record")
    expect(doiMapped.authors).toBeUndefined()

    const venueMapped = mapPublicationRecord({
      ...basePub,
      doi: null,
      url: "https://publisher.example.org/article/1",
    })
    expect(venueMapped.recordLabel).toBe("Open publication record")

    const fallback = mapPublicationRecord({ ...basePub, doi: null, url: null })
    expect(fallback.scholarUrl).toBe(scholarTitleSearchUrl("A Verified Paper"))
    expect(fallback.recordLabel).toBe("View on Google Scholar")

    const filters = derivePublicationFilters([
      ...baseline.publications.slice(0, 1),
      { ...fallback, topics: ["Graph ML", "Dengue Prediction"] },
    ])
    expect(filters.map((f) => f.value)).toEqual([
      "all",
      "Dengue Prediction",
      "Recommender Systems",
      "Graph ML",
    ])
  })
})

describe("Step 11 SEO metadata & JSON-LD", () => {
  it("uses managed SEO settings, OG image dimensions, and escapes `<` in JSON-LD", () => {
    const home = createBaselineHome("https://fallback.example")
    home.seo = {
      title: "Custom SEO Title — Dr. Salim G. Shaikh",
      description: "Custom verified description.",
      siteUrl: "https://salim.example",
      ogImage: {
        url: "https://media.example.com/og.png",
        alt: "Social card",
        width: 1200,
        height: 630,
      },
      analyticsId: null,
    }
    home.profile.introduction = "Intro with <script>alert(1)</script> marker."

    const metadata = buildPublicMetadata(home)
    expect(metadata.metadataBase?.toString()).toBe("https://salim.example/")
    expect(metadata.title).toEqual({
      absolute: "Custom SEO Title — Dr. Salim G. Shaikh",
    })
    expect(metadata.description).toBe("Custom verified description.")
    expect(metadata.openGraph).toMatchObject({
      url: "https://salim.example",
      images: [
        {
          url: "https://media.example.com/og.png",
          width: 1200,
          height: 630,
        },
      ],
    })
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" })
    const keywords = metadata.keywords as string[]
    expect(keywords).toEqual(
      expect.arrayContaining([
        "Salim G. Shaikh",
        "Salim Shaikh",
        "AIKTC",
        "CSE (AIML)",
      ])
    )

    const jsonLd = buildPersonJsonLd(home)
    // Scoped searches must never be asserted as canonical sameAs identities.
    expect(jsonLd.sameAs).toBeUndefined()
    expect(jsonLd.alumniOf).toHaveLength(3)
    expect(jsonLd.worksFor).toMatchObject({
      address: {
        addressLocality: "New Panvel",
        addressRegion: "Maharashtra",
        addressCountry: "IN",
      },
    })
    const serialized = serializeJsonLd(jsonLd)
    expect(serialized).not.toContain("<script>")
    expect(serialized).toContain("\\u003cscript>")

    home.socialLinks = [
      {
        platform: "scholar",
        label: "Google Scholar",
        href: "https://scholar.google.com/citations?user=Verified123",
        description: "Canonical",
      },
      {
        platform: "email",
        label: "Email",
        href: "mailto:salim@example.edu",
        description: "Direct",
      },
    ]
    expect(buildPersonJsonLd(home).sameAs).toEqual([
      "https://scholar.google.com/citations?user=Verified123",
    ])
  })
})

describe("Step 11 DB availability & fail-soft guards", () => {
  it("accepts only live postgres URLs and rejects Prisma's offline placeholder / other schemes", () => {
    expect(
      isLiveDatabaseUrl(
        "postgresql://user:pass@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
      )
    ).toBe(true)
    expect(isLiveDatabaseUrl("postgres://u:p@localhost:5432/portfolio")).toBe(
      true
    )
    expect(
      isLiveDatabaseUrl("postgresql://offline:offline@localhost:5432/offline")
    ).toBe(false)
    expect(isLiveDatabaseUrl("https://example.com/db")).toBe(false)
    expect(isLiveDatabaseUrl("not a url")).toBe(false)
    expect(isLiveDatabaseUrl("")).toBe(false)
  })

  it("skips DB during next build or zero-env, and honors preloaded PGlite at runtime", () => {
    expect(
      canQueryPublicDatabase(
        {
          NEXT_PHASE: BUILD_PHASE,
          DATABASE_URL: "postgres://u:p@db.example.com:5432/app",
        },
        true
      )
    ).toBe(false)
    expect(canQueryPublicDatabase({}, false)).toBe(false)
    expect(canQueryPublicDatabase({}, true)).toBe(true)
    expect(
      canQueryPublicDatabase(
        { DIRECT_URL: "postgres://u:p@db.example.com:5432/app" },
        false
      )
    ).toBe(true)
  })

  it("getPublicHome returns verified baseline during build / zero-env without touching Postgres", async () => {
    const built = await getPublicHome({
      NEXT_PHASE: BUILD_PHASE,
      DATABASE_URL: "postgres://u:p@unreachable.example:5432/app",
      NEXT_PUBLIC_SITE_URL: "https://salim.example",
    })
    expect(built.source).toBe("baseline")
    expect(built.seo.siteUrl).toBe("https://salim.example")

    const offline = await getPublicHome({
      DATABASE_URL: "postgresql://offline:offline@localhost:5432/offline",
    })
    expect(offline.source).toBe("baseline")
    expect(offline.publications).toHaveLength(4)
  })

  it("logs error class + Prisma code only (never connection strings)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    try {
      const secretUrl = "postgresql://user:SuperSecretPW@db.example/app"
      logPublicFallback(
        "home",
        Object.assign(new Error(`Can't reach ${secretUrl}`), {
          name: "PrismaClientInitializationError",
          code: "P1001",
        })
      )
      const output = warn.mock.calls.flat().join(" ")
      expect(output).toContain("PrismaClientInitializationError (P1001)")
      expect(output).not.toContain("SuperSecretPW")
      expect(output).not.toContain("db.example")
    } finally {
      warn.mockRestore()
    }
    const { db } = createPublicFakeDb({ fail: true })
    await expect(loadHomeSnapshotUncached(db)).rejects.toMatchObject({
      code: "P1001",
    })
  })
})
