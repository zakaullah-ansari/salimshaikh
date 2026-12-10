import { describe, expect, it } from "vitest"
import type {
  MediaRow,
  PrismaClient,
  ProfileRow,
  SettingsRow,
} from "@workspace/db"
import {
  PROFILE_ARRAY_LIMITS,
  SOCIAL_FORM_SPEC,
  createDefaultProfileInput,
  createDefaultSettingsInput,
  decodeFieldArray,
  decodeProfileForm,
  decodeSettingsForm,
  flattenFieldErrors,
  profileInputSchema,
  settingsInputSchema,
  socialLinkSchema,
  type Actor,
} from "@workspace/schemas"
import {
  ServiceError,
  createContentItem,
  createMediaRefValidator,
  createPrismaContentStore,
  getProfileForAdmin,
  getPublicProfile,
  getSettingsForAdmin,
  getPublicSettings,
  saveProfile,
  saveSettings,
  updateContentItem,
  type ContentStore,
  type MediaRefCheck,
} from "@workspace/services"

const ADMIN: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const IMAGE_ID = "33333333-3333-4333-8333-333333333333"
const PDF_ID = "44444444-4444-4444-8444-444444444444"
const DELETED_ID = "55555555-5555-4555-8555-555555555555"
const MISSING_ID = "66666666-6666-4666-8666-666666666666"
const T0 = new Date("2026-05-01T09:00:00.000Z")

function makeMediaRows(): MediaRow[] {
  const base = {
    key: "uploads/2026/33333333-3333-4333-8333-333333333333.png",
    size: 1024,
    url: "https://cdn.example.com/file",
    width: 1200,
    height: 630,
    alt: "Alt text",
    checksum: null,
    uploadedById: null,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  }
  return [
    { ...base, id: IMAGE_ID, filename: "portrait.png", mime: "image/png" },
    {
      ...base,
      id: PDF_ID,
      filename: "cv.pdf",
      mime: "application/pdf",
      key: "uploads/2026/44444444-4444-4444-8444-444444444444.pdf",
      url: "https://cdn.example.com/cv.pdf",
      width: null,
      height: null,
      alt: "Resume PDF",
    },
    {
      ...base,
      id: DELETED_ID,
      filename: "old.webp",
      mime: "image/webp",
      deletedAt: T0,
    },
  ]
}

function makeMediaClient(rows: MediaRow[]) {
  const calls: string[][] = []
  return {
    calls,
    media: {
      async findMany(args: {
        where: { id: { in: string[] }; deletedAt: null }
        select: { id: true; mime: true }
      }) {
        calls.push(args.where.id.in)
        return rows
          .filter(
            (r) => args.where.id.in.includes(r.id) && r.deletedAt === null
          )
          .map((r) => ({ id: r.id, mime: r.mime }))
      },
    },
  }
}

function makeProfileDb(mediaRows: MediaRow[] = makeMediaRows()) {
  let row: (ProfileRow & { resume?: Partial<MediaRow> | null }) | null = null
  const { calls: mediaCalls, media: mediaDelegate } = makeMediaClient(mediaRows)
  const profile = {
    async findFirst(args: {
      where: Record<string, unknown>
      include?: unknown
    }) {
      if (!row) return null
      if (args.where.deletedAt === null && row.deletedAt !== null) return null
      if (args.where.status && row.status !== args.where.status) return null
      if (!args.include) return { ...row }
      const resume = mediaRows.find((m) => m.id === row?.resumeMediaId) ?? null
      return {
        ...row,
        resume: resume
          ? {
              id: resume.id,
              url: resume.url,
              mime: resume.mime,
              deletedAt: resume.deletedAt,
            }
          : null,
      }
    },
    async create({ data }: { data: Record<string, unknown> }) {
      if (row) {
        throw Object.assign(new Error("Unique"), {
          code: "P2002",
          meta: { target: ["key"] },
        })
      }
      row = {
        ...(data as unknown as ProfileRow),
        order: 0,
        createdAt: (data.updatedAt as Date) ?? T0,
        deletedAt: null,
      }
      return { ...row }
    },
    async updateMany({
      where,
      data,
    }: {
      where: Record<string, unknown>
      data: Record<string, unknown>
    }) {
      if (
        !row ||
        row.deletedAt !== null ||
        (where.updatedAt instanceof Date &&
          row.updatedAt.getTime() !== where.updatedAt.getTime())
      ) {
        return { count: 0 }
      }
      row = { ...row, ...(data as Partial<ProfileRow>) }
      return { count: 1 }
    },
  }
  return {
    profile,
    db: { profile, media: mediaDelegate } as unknown as PrismaClient,
    mediaCalls,
    getRow: () => row,
    setRow: (next: ProfileRow | null) => {
      row = next
    },
  }
}

function makeSettingsDb(mediaRows: MediaRow[] = makeMediaRows()) {
  let row: SettingsRow | null = null
  const { media: mediaDelegate } = makeMediaClient(mediaRows)
  const settings = {
    async findFirst(args: { where: Record<string, unknown> }) {
      if (!row) return null
      if (args.where.deletedAt === null && row.deletedAt !== null) return null
      if (args.where.status && row.status !== args.where.status) return null
      return { ...row }
    },
    async create({ data }: { data: Record<string, unknown> }) {
      if (row) {
        throw Object.assign(new Error("Unique"), {
          code: "P2002",
          meta: { target: ["key"] },
        })
      }
      row = {
        ...(data as unknown as SettingsRow),
        order: 0,
        createdAt: (data.updatedAt as Date) ?? T0,
        deletedAt: null,
      }
      return { ...row }
    },
    async updateMany({
      where,
      data,
    }: {
      where: Record<string, unknown>
      data: Record<string, unknown>
    }) {
      if (
        !row ||
        row.deletedAt !== null ||
        (where.updatedAt instanceof Date &&
          row.updatedAt.getTime() !== where.updatedAt.getTime())
      ) {
        return { count: 0 }
      }
      row = { ...row, ...(data as Partial<SettingsRow>) }
      return { count: 1 }
    },
  }
  return {
    db: { settings, media: mediaDelegate } as unknown as PrismaClient,
    getRow: () => row,
    setRow: (next: SettingsRow | null) => {
      row = next
    },
  }
}

async function expectCode(
  promise: Promise<unknown>,
  code: ServiceError["code"]
): Promise<ServiceError> {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(ServiceError)
    expect((error as ServiceError).code).toBe(code)
    return error as ServiceError
  }
  throw new Error(`Expected ServiceError ${code}`)
}

describe("decodeFieldArray & Step 7 FormData decoders", () => {
  it("decodes contiguous allowlisted rows and ignores unknown/proto subkeys", () => {
    const fd = new FormData()
    fd.set("socials.0.platform", "scholar")
    fd.set("socials.0.label", "Scholar")
    fd.set("socials.0.href", "https://scholar.google.com/x")
    fd.set("socials.0.description", "")
    fd.set("socials.0.__proto__", "polluted")
    fd.set("socials.0.extra", "ignored")
    fd.set("socials.1.platform", "email")
    fd.set("socials.1.label", "Email")
    fd.set("socials.1.href", "mailto:lab@example.edu")

    const rows = decodeFieldArray(fd, "socials", SOCIAL_FORM_SPEC, 20)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual({
      platform: "scholar",
      label: "Scholar",
      href: "https://scholar.google.com/x",
      description: "",
    })
    expect(Object.keys(rows[0]!)).not.toContain("__proto__")
    expect(Object.keys(rows[0]!)).not.toContain("extra")
    expect(rows[1]?.platform).toBe("email")
  })

  it("stops at the first index gap and never reads beyond maxItems", () => {
    const fd = new FormData()
    fd.set("socials.0.label", "A")
    fd.set("socials.2.label", "After gap")
    expect(decodeFieldArray(fd, "socials", SOCIAL_FORM_SPEC, 20)).toHaveLength(
      1
    )

    const capped = new FormData()
    for (let i = 0; i <= PROFILE_ARRAY_LIMITS.socials; i += 1) {
      capped.set(`socials.${i}.label`, `L${i}`)
    }
    expect(
      decodeFieldArray(
        capped,
        "socials",
        SOCIAL_FORM_SPEC,
        PROFILE_ARRAY_LIMITS.socials
      )
    ).toHaveLength(PROFILE_ARRAY_LIMITS.socials)
    expect(
      decodeFieldArray(new FormData(), "socials", SOCIAL_FORM_SPEC, 20)
    ).toEqual([])
  })

  it("decodeProfileForm + decodeSettingsForm only read allowlisted keys", () => {
    const fd = new FormData()
    fd.set("name", "Dr. Salim G. Shaikh")
    fd.set("title", "HoD")
    fd.set("status", "PUBLISHED")
    fd.set("key", "other")
    fd.set("order", "9")
    fd.set("resumeUrl", "https://evil.example/x.pdf")
    fd.set("almaMaters.0.initials", "AU")
    fd.set("almaMaters.0.institution", "Amity University, Jaipur")
    fd.set("almaMaters.0.credential", "Ph.D. CSE · 2024")
    const decoded = decodeProfileForm(fd)
    expect(decoded).not.toHaveProperty("key")
    expect(decoded).not.toHaveProperty("order")
    expect(decoded).not.toHaveProperty("resumeUrl")
    expect(decoded.almaMaters).toEqual([
      {
        initials: "AU",
        institution: "Amity University, Jaipur",
        credential: "Ph.D. CSE · 2024",
      },
    ])

    const sfd = new FormData()
    sfd.set("seoTitle", "Title")
    sfd.set("seoDescription", "Description")
    sfd.set("siteUrl", "https://salimshaikh.example")
    sfd.set("analyticsId", "")
    sfd.set("ogImageMediaId", "")
    sfd.set("status", "DRAFT")
    const sDecoded = decodeSettingsForm(sfd)
    expect(sDecoded).not.toHaveProperty("status")
    expect(settingsInputSchema.parse(sDecoded)).toMatchObject({
      analyticsId: null,
      ogImageMediaId: null,
    })
  })
})

describe("Step 7 schema validation & exact nested field errors", () => {
  it("verified default singleton inputs pass their own schemas", () => {
    const defaults = createDefaultProfileInput()
    expect(profileInputSchema.parse(defaults)).toEqual(defaults)
    expect(defaults.bio.split("\n\n")).toHaveLength(3)
    expect(defaults.email).toBeNull()
    const mutated = createDefaultProfileInput()
    mutated.socials.pop()
    expect(createDefaultProfileInput().socials).toHaveLength(2)

    const settings = createDefaultSettingsInput("https://salimshaikh.example")
    expect(settingsInputSchema.parse(settings)).toEqual(settings)
    expect(settings.seoDescription.length).toBeLessThanOrEqual(320)
  })

  it("socialLinkSchema accepts https/mailto and rejects unsafe schemes", () => {
    for (const href of [
      "https://scholar.google.com/citations?user=abc",
      "mailto:salim@aiktc.ac.in",
    ]) {
      expect(
        socialLinkSchema.safeParse({ platform: "scholar", label: "L", href })
          .success
      ).toBe(true)
    }
    for (const href of [
      "javascript:alert(1)",
      "http://insecure.example",
      "mailto:not-an-email",
      "https://exa mple.com",
      'https://example.com/"onmouseover="x',
      "",
    ]) {
      expect(
        socialLinkSchema.safeParse({ platform: "scholar", label: "L", href })
          .success
      ).toBe(false)
    }
  })

  it("settings reject non-http(s) site URLs and unsafe analytics IDs", () => {
    const base = createDefaultSettingsInput("http://localhost:3000")
    expect(settingsInputSchema.parse(base).siteUrl).toBe(
      "http://localhost:3000"
    )
    for (const siteUrl of [
      "javascript:alert(1)",
      "data:text/html,x",
      "ftp://files.example.com",
      "not a url",
    ]) {
      expect(settingsInputSchema.safeParse({ ...base, siteUrl }).success).toBe(
        false
      )
    }
    for (const analyticsId of [
      '<script>alert("x")</script>',
      "G-ABC 123",
      'G-"quoted"',
      "-leading-hyphen",
    ]) {
      expect(
        settingsInputSchema.safeParse({ ...base, analyticsId }).success
      ).toBe(false)
    }
    for (const analyticsId of ["G-ABC123", "GTM-X_1", "", null]) {
      expect(
        settingsInputSchema.safeParse({ ...base, analyticsId }).success
      ).toBe(true)
    }
  })

  it("flattenFieldErrors emits exact dot paths for array items and _form for root issues", () => {
    const parsed = profileInputSchema.safeParse({
      ...createDefaultProfileInput(),
      name: "",
      socials: [
        { platform: "scholar", label: "Scholar", href: "javascript:x" },
        { platform: "bad", label: "", href: "https://ok.example" },
      ],
      almaMaters: [{ initials: "", institution: "Amity", credential: "Ph.D." }],
    })
    expect(parsed.success).toBe(false)
    if (parsed.success) return
    const errors = flattenFieldErrors(parsed.error)!
    expect(errors.name?.[0]).toBe("Name is required")
    expect(errors["socials.0.href"]?.[0]).toMatch(/https:\/\/|mailto:/)
    expect(errors["socials.1.platform"]?.[0]).toBeTruthy()
    expect(errors["socials.1.label"]?.[0]).toBe("Label is required")
    expect(errors["almaMaters.0.initials"]?.[0]).toBe("Initials are required")
  })
})

describe("Profile singleton service", () => {
  it("enforces admin auth on reads and writes", async () => {
    const { db } = makeProfileDb()
    await expectCode(getProfileForAdmin(null, db), "UNAUTHORIZED")
    await expectCode(
      saveProfile(null, createDefaultProfileInput(), "", db),
      "UNAUTHORIZED"
    )
    await expectCode(
      saveProfile(
        { ...ADMIN, role: "VIEWER" as Actor["role"] },
        createDefaultProfileInput(),
        "",
        db
      ),
      "FORBIDDEN"
    )
  })

  it("returns null before first save (no write on GET), then creates once", async () => {
    const { db, getRow, mediaCalls } = makeProfileDb()
    expect(await getProfileForAdmin(ADMIN, db)).toBeNull()
    expect(getRow()).toBeNull()
    expect(await getPublicProfile(db)).toBeNull()

    const input = createDefaultProfileInput()
    input.location = ""
    input.avatarMediaId = IMAGE_ID
    input.resumeMediaId = PDF_ID
    const first = await saveProfile(ADMIN, input, "", db, { now: () => T0 })
    expect(first.created).toBe(true)
    expect(first.before).toBeNull()
    expect(first.after.key).toBe("default")
    expect(first.after.location).toBeNull()
    expect(first.after.updatedAt.toISOString()).toBe(T0.toISOString())
    expect(mediaCalls[0]?.sort()).toEqual([IMAGE_ID, PDF_ID].sort())

    const loaded = await getProfileForAdmin(ADMIN, db)
    expect(loaded?.name).toBe("Dr. Salim G. Shaikh")

    // Blank revision after creation is a lost-update attempt -> CONFLICT.
    await expectCode(saveProfile(ADMIN, input, "", db), "CONFLICT")
  })

  it("updates with CAS, rejects stale revisions & concurrent count=0, advances frozen clocks", async () => {
    const { db, profile } = makeProfileDb()
    const clock = { now: () => T0 }
    const first = await saveProfile(
      ADMIN,
      createDefaultProfileInput(),
      "",
      db,
      clock
    )
    const rev1 = first.after.updatedAt.toISOString()

    const nextInput = createDefaultProfileInput()
    nextInput.tagline = "Updated tagline"
    const second = await saveProfile(ADMIN, nextInput, rev1, db, clock)
    expect(second.created).toBe(false)
    expect(second.before?.tagline).toBe(first.after.tagline)
    expect(second.after.tagline).toBe("Updated tagline")
    expect(second.after.updatedAt.getTime()).toBeGreaterThan(
      first.after.updatedAt.getTime()
    )

    // Replaying rev1 is now stale.
    const err = await expectCode(
      saveProfile(ADMIN, nextInput, rev1, db, clock),
      "CONFLICT"
    )
    expect(err.safeMessage).toMatch(/another tab/i)

    // Simulate a concurrent writer winning between findFirst and updateMany.
    const racingDb = {
      profile: { ...profile, updateMany: async () => ({ count: 0 }) },
    } as unknown as PrismaClient
    await expectCode(
      saveProfile(
        ADMIN,
        nextInput,
        second.after.updatedAt.toISOString(),
        racingDb,
        clock
      ),
      "CONFLICT"
    )
  })

  it("blocks direct ARCHIVED -> PUBLISHED edits", async () => {
    const { db, getRow, setRow } = makeProfileDb()
    const first = await saveProfile(
      ADMIN,
      createDefaultProfileInput(),
      "",
      db,
      { now: () => T0 }
    )
    const row = getRow()!
    void first
    setRow({ ...row, status: "ARCHIVED" })
    const err = await expectCode(
      saveProfile(
        ADMIN,
        { ...createDefaultProfileInput(), status: "PUBLISHED" },
        row.updatedAt.toISOString(),
        db
      ),
      "CONFLICT"
    )
    expect(err.fieldErrors?.status?.[0]).toMatch(/archived/i)
  })

  it("rejects missing, soft-deleted, and wrong-MIME media references per field", async () => {
    const { db } = makeProfileDb()
    const base = createDefaultProfileInput()

    const missing = await expectCode(
      saveProfile(ADMIN, { ...base, avatarMediaId: MISSING_ID }, "", db),
      "VALIDATION"
    )
    expect(missing.fieldErrors?.avatarMediaId?.[0]).toMatch(/not found/i)

    const deleted = await expectCode(
      saveProfile(ADMIN, { ...base, avatarMediaId: DELETED_ID }, "", db),
      "VALIDATION"
    )
    expect(deleted.fieldErrors?.avatarMediaId?.[0]).toBeTruthy()

    const swapped = await expectCode(
      saveProfile(
        ADMIN,
        { ...base, avatarMediaId: PDF_ID, resumeMediaId: IMAGE_ID },
        "",
        db
      ),
      "VALIDATION"
    )
    expect(swapped.fieldErrors?.avatarMediaId?.[0]).toMatch(/JPG, PNG/i)
    expect(swapped.fieldErrors?.resumeMediaId?.[0]).toMatch(/PDF/i)
  })

  it("getPublicProfile filters non-published rows and resolves safe HTTPS resumeUrl", async () => {
    const media = makeMediaRows()
    const { db } = makeProfileDb(media)
    const draft = { ...createDefaultProfileInput(), status: "DRAFT" as const }
    await saveProfile(ADMIN, draft, "", db)
    expect(await getPublicProfile(db)).toBeNull()

    const published = {
      ...createDefaultProfileInput(),
      resumeMediaId: PDF_ID,
      status: "PUBLISHED" as const,
    }
    const { db: liveDb } = makeProfileDb(media)
    await saveProfile(ADMIN, published, "", liveDb)
    const pub = await getPublicProfile(liveDb)
    expect(pub?.resumeUrl).toBe("https://cdn.example.com/cv.pdf")

    // Image in resume slot / deleted / non-HTTPS never leaks a resumeUrl.
    const httpMedia = makeMediaRows().map((m) =>
      m.id === PDF_ID ? { ...m, url: "http://insecure.example/cv.pdf" } : m
    )
    const { db: httpDb } = makeProfileDb(httpMedia)
    await saveProfile(ADMIN, published, "", httpDb)
    expect((await getPublicProfile(httpDb))?.resumeUrl).toBeNull()
  })
})

describe("Settings singleton service", () => {
  it("creates on first save, normalizes trailing slashes, enforces CAS & OG image MIME", async () => {
    const { db } = makeSettingsDb()
    expect(await getSettingsForAdmin(ADMIN, db)).toBeNull()
    expect(await getPublicSettings(db)).toBeNull()

    const bad = await expectCode(
      saveSettings(
        ADMIN,
        {
          ...createDefaultSettingsInput("https://salimshaikh.example"),
          ogImageMediaId: PDF_ID,
        },
        "",
        db
      ),
      "VALIDATION"
    )
    expect(bad.fieldErrors?.ogImageMediaId?.[0]).toMatch(/JPG, PNG/i)

    const first = await saveSettings(
      ADMIN,
      {
        ...createDefaultSettingsInput("https://salimshaikh.example/"),
        ogImageMediaId: IMAGE_ID,
        analyticsId: "G-TEST123",
      },
      "",
      db,
      { now: () => T0 }
    )
    expect(first.created).toBe(true)
    expect(first.after.siteUrl).toBe("https://salimshaikh.example")
    expect(first.after.status).toBe("PUBLISHED")
    expect((await getPublicSettings(db))?.analyticsId).toBe("G-TEST123")

    await expectCode(
      saveSettings(
        ADMIN,
        createDefaultSettingsInput("https://other.example"),
        T0.toISOString(),
        { ...makeSettingsDb().db, settings: staleUpdateDelegate(db) }
      ),
      "CONFLICT"
    )

    const updated = await saveSettings(
      ADMIN,
      {
        ...createDefaultSettingsInput("https://salimshaikh.example"),
        seoTitle: "Updated SEO title",
      },
      first.after.updatedAt.toISOString(),
      db
    )
    expect(updated.created).toBe(false)
    expect(updated.after.seoTitle).toBe("Updated SEO title")
    expect(updated.after.ogImageMediaId).toBeNull()
  })
})

function staleUpdateDelegate(db: PrismaClient): PrismaClient["settings"] {
  return {
    ...db.settings,
    updateMany: async () => ({ count: 0 }),
  } as unknown as PrismaClient["settings"]
}

describe("Content module mediaRefs wiring", () => {
  const rowBase = {
    id: "22222222-2222-4222-8222-222222222222",
    slug: "post",
    title: "Post",
    excerpt: "",
    content: "Hello world",
    tags: [] as string[],
    coverMediaId: null as string | null,
    readingTime: 1,
    publishedAt: null,
    status: "DRAFT" as const,
    order: 0,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  }

  function makeStore(media: ReturnType<typeof makeMediaClient>) {
    return {
      entityLabel: "blog post",
      delegate: {},
      activeOrderBy: [],
      nextOrder: async () => 0,
      createRow: async (data: Record<string, unknown>) => ({
        ...rowBase,
        ...data,
      }),
      updateRow: async (_id: string, data: Record<string, unknown>) => ({
        ...rowBase,
        ...data,
      }),
      findById: async () => ({ ...rowBase }),
      countWhere: async () => 0,
      countByStatus: async () => ({
        ALL: 0,
        DRAFT: 0,
        PUBLISHED: 0,
        ARCHIVED: 0,
      }),
      validateMediaRefs: createMediaRefValidator(media),
    } as unknown as ContentStore<typeof rowBase>
  }

  const config = {
    schema: {
      parse: (v: unknown) =>
        v as { status: "DRAFT"; coverMediaId: string | null },
    },
    mapRow: (r: typeof rowBase) => r,
    toData: (input: { coverMediaId: string | null }) => ({
      coverMediaId: input.coverMediaId,
    }),
    mediaRefs: (input: { coverMediaId: string | null }): MediaRefCheck[] => [
      { field: "coverMediaId", id: input.coverMediaId, kind: "image" },
    ],
  }

  it("skips media lookup when FK is null", async () => {
    const media = makeMediaClient(makeMediaRows())
    const store = makeStore(media)
    await createContentItem(
      ADMIN,
      { status: "DRAFT", coverMediaId: null },
      store,
      config
    )
    expect(media.calls).toHaveLength(0)
  })

  it("rejects PDF or deleted covers on create and update with inline field errors", async () => {
    const media = makeMediaClient(makeMediaRows())
    const store = makeStore(media)
    const err = await expectCode(
      createContentItem(
        ADMIN,
        { status: "DRAFT", coverMediaId: PDF_ID },
        store,
        config
      ),
      "VALIDATION"
    )
    expect(err.fieldErrors?.coverMediaId?.[0]).toMatch(/JPG, PNG/i)

    await expectCode(
      updateContentItem(
        ADMIN,
        rowBase.id,
        { status: "DRAFT", coverMediaId: DELETED_ID },
        store,
        config
      ),
      "VALIDATION"
    )

    await updateContentItem(
      ADMIN,
      rowBase.id,
      { status: "DRAFT", coverMediaId: IMAGE_ID },
      store,
      config
    )
  })

  it("createPrismaContentStore exposes a DB-backed validateMediaRefs", async () => {
    const media = makeMediaClient(makeMediaRows())
    const store = createPrismaContentStore(
      media as unknown as PrismaClient,
      () => ({}) as never,
      {
        entityLabel: "article",
        getConfirmationText: (row) =>
          String((row as { title?: string }).title ?? ""),
      }
    )
    await expectCode(
      store.validateMediaRefs!([
        { field: "coverMediaId", id: MISSING_ID, kind: "image" },
      ]),
      "VALIDATION"
    )
    await expect(
      store.validateMediaRefs!([
        { field: "coverMediaId", id: IMAGE_ID, kind: "image" },
      ])
    ).resolves.toBeUndefined()
  })
})
