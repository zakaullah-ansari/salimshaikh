import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  CACHE_TAGS,
  faqInputSchema,
  type Actor,
  type MediaAsset,
} from "@workspace/schemas"
import type {
  ContentStore,
  PermanentMediaDeleteOutcome,
} from "@workspace/services"

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn<(path: string, type?: "page" | "layout") => void>(),
  updateTag: vi.fn<(tag: string) => void>(),
  redirect: vi.fn<(url: string) => never>((url) => {
    throw Object.assign(new Error(`NEXT_REDIRECT:${url}`), {
      digest: "NEXT_REDIRECT",
      url,
    })
  }),
  after: vi.fn<(_fn: () => Promise<void>) => void>(),
  scheduleAudit: vi.fn(),
  requireAdmin: vi.fn(),
  updateMediaMetadata: vi.fn(),
  trashMedia: vi.fn(),
  restoreMedia: vi.fn(),
  permanentlyDeleteMedia: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
  updateTag: mocks.updateTag,
  revalidateTag: vi.fn(),
}))
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  notFound: vi.fn(),
}))
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      "x-real-ip": "127.0.0.1",
      "user-agent": "step11-vitest",
    }),
  cookies: async () => ({
    get: () => undefined,
    set: () => {},
    delete: () => {},
  }),
}))
vi.mock("next/server", () => ({
  after: mocks.after,
}))
vi.mock("./auth-context", () => ({
  requireAdmin: mocks.requireAdmin,
  getOptionalAdmin: async () => mocks.requireAdmin(),
  requireAdminOrRedirect: async () => mocks.requireAdmin(),
}))
vi.mock("./audit", () => ({
  scheduleAudit: mocks.scheduleAudit,
  scheduleLoginFailedAudit: vi.fn(),
}))
vi.mock("./media-runtime", () => ({
  getMediaStorageDeps: () => ({
    storage: null,
    grantSecret: "s".repeat(32),
    publicBaseUrl: null,
    missingKeys: [],
  }),
}))
vi.mock("@workspace/services", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/services")>()),
  updateMediaMetadata: mocks.updateMediaMetadata,
  trashMedia: mocks.trashMedia,
  restoreMedia: mocks.restoreMedia,
  permanentlyDeleteMedia: mocks.permanentlyDeleteMedia,
}))

import { createContentActionHandlers } from "./content-actions"
import { createSingletonActionHandlers } from "./singleton-actions"
import {
  hardDeleteMediaAction,
  restoreMediaAction,
  trashMediaAction,
  updateMediaMetadataAction,
} from "../media"

const ADMIN: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const ITEM_ID = "22222222-2222-4222-8222-222222222222"
const ITEM_ID_2 = "33333333-3333-4333-8333-333333333333"
const MEDIA_ID = "44444444-4444-4444-8444-444444444444"

interface TestRow {
  id: string
  question: string
  answer: string
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
  order: number
  publishedAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

function makeRow(overrides: Partial<TestRow> = {}): TestRow {
  const now = new Date("2026-12-01T00:00:00.000Z")
  return {
    id: ITEM_ID,
    question: "What is your research focus?",
    answer: "Machine learning for healthcare.",
    status: "DRAFT",
    order: 1,
    publishedAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

function createFakeFaqStore(initial: TestRow[]): ContentStore<TestRow> {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]))
  const touch = (row: TestRow): TestRow => ({
    ...row,
    updatedAt: new Date(row.updatedAt.getTime() + 1000),
  })
  const store: ContentStore<TestRow> = {
    entityLabel: "FAQ",
    delegate: {} as ContentStore<TestRow>["delegate"],
    activeOrderBy: [{ order: "asc" }],
    async findById(id) {
      const row = rows.get(id)
      return row && !row.deletedAt ? { ...row } : null
    },
    async updateStatus(id, data) {
      const current = rows.get(id)
      if (!current) throw new Error("missing")
      const next = touch({
        ...current,
        status: data.status,
        publishedAt: data.publishedAt ?? current.publishedAt,
        deletedAt: data.status === "ARCHIVED" ? current.deletedAt : null,
      })
      rows.set(id, next)
      return { ...next }
    },
    async findManyByIds(ids) {
      return ids.flatMap((id) => {
        const row = rows.get(id)
        return row && !row.deletedAt ? [{ ...row }] : []
      })
    },
    async updateManyStatus(ids, data) {
      const out: TestRow[] = []
      for (const id of ids) {
        const current = rows.get(id)
        if (!current) continue
        const next = touch({
          ...current,
          status: data.status,
          publishedAt: data.publishedAt ?? current.publishedAt,
        })
        rows.set(id, next)
        out.push({ ...next })
      }
      return out
    },
    async listActiveIds() {
      return [...rows.values()]
        .filter((row) => !row.deletedAt)
        .sort((a, b) => a.order - b.order)
        .map((row) => row.id)
    },
    async applyOrders(ordered) {
      return ordered.map((entry) => {
        const current = rows.get(entry.id)!
        const next = touch({ ...current, order: entry.order })
        rows.set(entry.id, next)
        return { ...next }
      })
    },
    async findByIdIncludingDeleted(id) {
      const row = rows.get(id)
      return row ? { ...row } : null
    },
    getConfirmationText(row) {
      return row.question
    },
    async deleteById(id) {
      rows.delete(id)
    },
    async nextOrder() {
      return rows.size + 1
    },
    async createRow(data) {
      const row = makeRow({ ...(data as Partial<TestRow>) })
      rows.set(row.id, row)
      return { ...row }
    },
    async updateRow(id, data) {
      const current = rows.get(id)!
      const next = touch({ ...current, ...(data as Partial<TestRow>) })
      rows.set(id, next)
      return { ...next }
    },
    async countWhere() {
      return rows.size
    },
    async countByStatus() {
      return {
        ALL: rows.size,
        DRAFT: 0,
        PUBLISHED: 0,
        ARCHIVED: 0,
        TRASH: 0,
      }
    },
  }
  return store
}

function pathsCalled(): string[] {
  return mocks.revalidatePath.mock.calls.map(([path]) => path)
}

function tagsCalled(): string[] {
  return mocks.updateTag.mock.calls.map(([tag]) => tag)
}

async function expectRedirect(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    if (
      error instanceof Error &&
      "digest" in error &&
      error.digest === "NEXT_REDIRECT"
    ) {
      return (error as unknown as { url: string }).url
    }
    throw error
  }
  throw new Error("Expected redirect")
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.requireAdmin.mockResolvedValue(ADMIN)
})

describe("Step 11 createContentActionHandlers public cache/path invalidation", () => {
  const setup = (rows: TestRow[] = [makeRow()]) => {
    const store = createFakeFaqStore(rows)
    const domain = (row: TestRow) => ({
      id: row.id,
      question: row.question,
      answer: row.answer,
      status: row.status,
    })
    const handlers = createContentActionHandlers<
      TestRow,
      ReturnType<typeof faqInputSchema.parse>,
      ReturnType<typeof domain>
    >({
      schema: faqInputSchema,
      decodeForm: (fd) => ({
        question: String(fd.get("question") ?? ""),
        answer: String(fd.get("answer") ?? ""),
        status: String(fd.get("status") ?? "DRAFT"),
      }),
      entity: "Faq",
      cacheModule: "faqs",
      basePath: "/admin/faqs",
      getStore: () => store,
      createItem: async (_actor, input) =>
        domain({ ...makeRow({ id: ITEM_ID_2 }), ...input }),
      updateItem: async (_actor, id, input) => {
        const current = rows.find((r) => r.id === id) ?? makeRow({ id })
        const after = { ...current, ...input }
        return { before: domain(current), after: domain(after) }
      },
    })
    return { handlers }
  }

  it("create expires module + public:home tags and `/`, `/admin`, `/admin/audit`, module list", async () => {
    const { handlers } = setup()
    const fd = new FormData()
    fd.set("question", "New FAQ?")
    fd.set("answer", "Verified answer.")
    fd.set("status", "PUBLISHED")

    const url = await expectRedirect(handlers.createAction(null, fd))
    expect(url).toBe("/admin/faqs?saved=published")
    expect(tagsCalled()).toEqual(
      expect.arrayContaining([CACHE_TAGS.faqs, CACHE_TAGS.home])
    )
    expect(pathsCalled()).toEqual([
      "/admin/faqs",
      "/admin",
      "/admin/audit",
      "/",
    ])
    expect(mocks.scheduleAudit).toHaveBeenCalledTimes(1)
  })

  it("update also expires the edit route and `/`", async () => {
    const { handlers } = setup()
    const fd = new FormData()
    fd.set("id", ITEM_ID)
    fd.set("question", "Edited FAQ?")
    fd.set("answer", "Edited answer.")
    fd.set("status", "PUBLISHED")

    const url = await expectRedirect(handlers.updateAction(null, fd))
    expect(url).toBe("/admin/faqs?saved=published")
    expect(pathsCalled()).toContain("/")
    expect(pathsCalled()).toContain(`/admin/faqs/${ITEM_ID}/edit`)
    expect(tagsCalled()).toEqual(
      expect.arrayContaining([CACHE_TAGS.faqs, CACHE_TAGS.home])
    )
  })

  it("transition, bulk, reorder, and hard-delete all expire `/` + module/home tags", async () => {
    const { handlers } = setup([
      makeRow({ id: ITEM_ID, order: 1 }),
      makeRow({ id: ITEM_ID_2, order: 2, question: "Second question?" }),
    ])

    const transition = await handlers.transitionAction({
      id: ITEM_ID,
      transition: "PUBLISH",
    })
    expect(transition.ok).toBe(true)
    expect(pathsCalled()).toContain("/")

    vi.clearAllMocks()
    mocks.requireAdmin.mockResolvedValue(ADMIN)
    const bulk = await handlers.bulkAction({
      ids: [ITEM_ID, ITEM_ID_2],
      transition: "PUBLISH",
    })
    expect(bulk.ok).toBe(true)
    expect(pathsCalled()).toContain("/")
    expect(tagsCalled()).toEqual(
      expect.arrayContaining([CACHE_TAGS.faqs, CACHE_TAGS.home])
    )

    vi.clearAllMocks()
    mocks.requireAdmin.mockResolvedValue(ADMIN)
    const reordered = await handlers.reorderAction({
      items: [
        { id: ITEM_ID_2, order: 1 },
        { id: ITEM_ID, order: 2 },
      ],
    })
    expect(reordered.ok).toBe(true)
    expect(pathsCalled()).toContain("/")

    vi.clearAllMocks()
    mocks.requireAdmin.mockResolvedValue(ADMIN)
    await handlers.transitionAction({ id: ITEM_ID, transition: "ARCHIVE" })
    vi.clearAllMocks()
    mocks.requireAdmin.mockResolvedValue(ADMIN)
    const fd = new FormData()
    fd.set("id", ITEM_ID)
    fd.set("confirmTitle", "What is your research focus?")
    const deleted = await handlers.hardDeleteAction(null, fd)
    expect(deleted?.ok).toBe(true)
    expect(pathsCalled()).toContain("/")
    expect(tagsCalled()).toEqual(
      expect.arrayContaining([CACHE_TAGS.faqs, CACHE_TAGS.home])
    )
  })
})

describe("Step 12 createContentActionHandlers public paths invalidation", () => {
  const setup = () => {
    const store = createFakeFaqStore([makeRow()])
    const handlers = createContentActionHandlers<
      TestRow,
      ReturnType<typeof faqInputSchema.parse>,
      TestRow
    >({
      schema: faqInputSchema,
      decodeForm: (fd) => ({
        question: String(fd.get("question") ?? ""),
        answer: String(fd.get("answer") ?? ""),
        status: String(fd.get("status") ?? "DRAFT"),
      }),
      entity: "Faq",
      cacheModule: "faqs",
      basePath: "/admin/faqs",
      publicPaths: ["/faqs", { path: "/faqs/[slug]", type: "page" }],
      getStore: () => store,
      createItem: async (_actor, input) =>
        makeRow({
          id: ITEM_ID_2,
          ...input,
          status: input.status as TestRow["status"],
        }),
      updateItem: async (_actor, id, input) => {
        const before = makeRow({ id })
        const after = { ...before, ...input } as TestRow
        return { before, after }
      },
    })
    return { handlers }
  }

  it("create expires public list + dynamic [slug] page via type:page revalidatePath", async () => {
    const { handlers } = setup()
    const fd = new FormData()
    fd.set("question", "New public FAQ?")
    fd.set("answer", "Verified answer.")
    fd.set("status", "PUBLISHED")

    await expectRedirect(handlers.createAction(null, fd))
    expect(pathsCalled()).toEqual([
      "/admin/faqs",
      "/admin",
      "/admin/audit",
      "/",
      "/faqs",
      "/faqs/[slug]",
    ])
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/faqs/[slug]", "page")
  })

  it("update expires the same public routes", async () => {
    const { handlers } = setup()
    const fd = new FormData()
    fd.set("id", ITEM_ID)
    fd.set("question", "Edited public FAQ?")
    fd.set("answer", "Edited answer.")
    fd.set("status", "PUBLISHED")

    await expectRedirect(handlers.updateAction(null, fd))
    expect(pathsCalled()).toContain("/faqs")
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/faqs/[slug]", "page")
    expect(pathsCalled()).toContain(`/admin/faqs/${ITEM_ID}/edit`)
  })
})

describe("Step 11 singleton save invalidation", () => {
  it("expires `/` alongside admin paths and home tag", async () => {
    const after = {
      key: "default",
      status: "PUBLISHED" as const,
      updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    }
    const { saveAction } = createSingletonActionHandlers<
      { seoTitle: string },
      typeof after
    >({
      schema: {
        parse: (value) => value as { seoTitle: string },
      },
      decodeForm: (fd) => ({ seoTitle: String(fd.get("seoTitle") ?? "") }),
      entity: "Settings",
      cacheModule: "settings",
      basePath: "/admin/settings",
      save: async () => ({ created: false, before: after, after }),
    })
    const fd = new FormData()
    fd.set("seoTitle", "Updated title")
    fd.set("expectedUpdatedAt", "2026-12-01T00:00:00.000Z")

    await expectRedirect(saveAction(null, fd))
    expect(pathsCalled()).toContain("/")
    expect(tagsCalled()).toEqual(
      expect.arrayContaining([CACHE_TAGS.settings, CACHE_TAGS.home])
    )
  })
})

describe("Step 11 media metadata & lifecycle invalidation", () => {
  const asset: MediaAsset = {
    id: MEDIA_ID,
    filename: "portrait.png",
    key: `uploads/2026/${MEDIA_ID}.png`,
    mime: "image/png",
    size: 2048,
    url: `https://media.example.com/uploads/2026/${MEDIA_ID}.png`,
    width: 512,
    height: 512,
    alt: "Portrait",
    checksum: null,
    uploadedById: ADMIN.id,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    deletedAt: null,
  }
  const expectedMediaTags = [
    CACHE_TAGS.media,
    CACHE_TAGS.home,
    CACHE_TAGS.profile,
    CACHE_TAGS.settings,
    CACHE_TAGS.articles,
    CACHE_TAGS.blogs,
    CACHE_TAGS.certifications,
  ]

  it("updateMediaMetadataAction expires `/` + all media-dependent public tags", async () => {
    mocks.updateMediaMetadata.mockResolvedValue({
      before: asset,
      after: { ...asset, alt: "Updated portrait" },
    })
    const result = await updateMediaMetadataAction({
      id: MEDIA_ID,
      alt: "Updated portrait",
      filename: "portrait.png",
    })
    expect(result.ok).toBe(true)
    expect(pathsCalled()).toEqual([
      "/admin/media",
      "/admin/audit",
      "/",
      "/articles",
      "/articles/[slug]",
      "/blogs",
      "/blogs/[slug]",
      "/certifications",
    ])
    expect(tagsCalled()).toEqual(expect.arrayContaining(expectedMediaTags))
  })

  it("trash & restore expire `/` + dependent tags only when changed", async () => {
    const trashed = {
      ...asset,
      deletedAt: new Date("2026-12-02T00:00:00.000Z"),
    }
    mocks.trashMedia.mockResolvedValue({
      before: asset,
      after: trashed,
      changed: true,
    })
    expect((await trashMediaAction({ id: MEDIA_ID })).ok).toBe(true)
    expect(pathsCalled()).toContain("/")
    expect(tagsCalled()).toEqual(expect.arrayContaining(expectedMediaTags))

    vi.clearAllMocks()
    mocks.requireAdmin.mockResolvedValue(ADMIN)
    mocks.trashMedia.mockResolvedValue({
      before: trashed,
      after: trashed,
      changed: false,
    })
    expect((await trashMediaAction({ id: MEDIA_ID })).ok).toBe(true)
    expect(mocks.updateTag).not.toHaveBeenCalled()
    expect(mocks.revalidatePath).not.toHaveBeenCalled()

    mocks.restoreMedia.mockResolvedValue({
      before: trashed,
      after: asset,
      changed: true,
    })
    expect((await restoreMediaAction({ id: MEDIA_ID })).ok).toBe(true)
    expect(pathsCalled()).toContain("/")
    expect(tagsCalled()).toEqual(expect.arrayContaining(expectedMediaTags))
  })

  it("hardDeleteMediaAction expires `/` + dependent tags", async () => {
    const outcome: PermanentMediaDeleteOutcome = {
      deleted: {
        ...asset,
        deletedAt: new Date("2026-12-02T00:00:00.000Z"),
      },
      objectRemoved: true,
      objectDeleteFailed: false,
    }
    mocks.permanentlyDeleteMedia.mockResolvedValue(outcome)
    const result = await hardDeleteMediaAction({
      id: MEDIA_ID,
      confirmFilename: "portrait.png",
    })
    expect(result.ok).toBe(true)
    expect(pathsCalled()).toEqual([
      "/admin/media",
      "/admin/audit",
      "/",
      "/articles",
      "/articles/[slug]",
      "/blogs",
      "/blogs/[slug]",
      "/certifications",
    ])
    expect(tagsCalled()).toEqual(expect.arrayContaining(expectedMediaTags))
  })
})
