import { describe, expect, it, vi } from "vitest"
import type {
  BlogRow,
  EducationRow,
  ExperienceRow,
  FaqRow,
  PrismaClient,
} from "@workspace/db"
import {
  WORDS_PER_MINUTE,
  blogInputSchema,
  certificationInputSchema,
  decodeBlogForm,
  decodeEducationForm,
  decodeExperienceForm,
  decodeFaqForm,
  experienceInputSchema,
  flattenFieldErrors,
  readingTimeFromContent,
  type Actor,
} from "@workspace/schemas"
import {
  ServiceError,
  assertHardDeleteAllowed,
  createBlog,
  createEducationStore,
  createExperienceStore,
  createFaq,
  createFaqStore,
  listPublicSpecializations,
  updateBlog,
  updateExperience,
} from "@workspace/services"

const ADMIN: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const ITEM_ID = "22222222-2222-4222-8222-222222222222"
const NOW = new Date("2026-03-01T09:00:00.000Z")
const clock = { now: () => NOW }

describe("readingTimeFromContent", () => {
  it("returns minimum 1 minute for empty content", () => {
    expect(readingTimeFromContent("")).toBe(1)
    expect(readingTimeFromContent("   \n ")).toBe(1)
  })

  it("preserves single-letter uppercase words, acronyms, and digits", () => {
    // Regression: `/[#>*_`~\[\\]()!-]/g` parsed `!-]` as ASCII range 33..93,
    // stripping A-Z and 0-9 so "I" and "A" vanished from the word count.
    expect(readingTimeFromContent("I am a researcher")).toBe(1)
    const text = Array(51).fill("I A MRI 2026").join(" ") // 204 words
    expect(readingTimeFromContent(text)).toBe(2)
  })

  it("uses max(1, ceil(words / 200)) boundaries", () => {
    const words = (n: number) => Array(n).fill("word").join(" ")
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE))).toBe(1)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE + 1))).toBe(2)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE * 2))).toBe(2)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE * 2 + 1))).toBe(3)
  })

  it("excludes fenced code blocks and HTML tags before counting", () => {
    const prose = Array(10).fill("prose").join(" ")
    const code =
      "```ts\n" + Array(500).fill("const x = 1;").join("\n") + "\n```"
    expect(readingTimeFromContent(`<p>${prose}</p>\n${code}`)).toBe(1)
  })
})

describe("Step 6 FormData decoders & schema refinements", () => {
  it("decodes allowlisted keys only (never trusts readingTime/order/__proto__)", () => {
    const fd = new FormData()
    fd.set("title", "Notes on ensemble learning")
    fd.set("slug", "notes-on-ensemble-learning")
    fd.set("excerpt", "Short summary")
    fd.set("content", "word ".repeat(401))
    fd.set("tags", "ML, Healthcare\nIoT, ML")
    fd.set("readingTime", "999")
    fd.set("order", "42")
    fd.set("__proto__", "polluted")

    const decoded = decodeBlogForm(fd)
    expect(decoded.tags).toEqual(["ML", "Healthcare", "IoT"])
    expect(decoded).not.toHaveProperty("readingTime")
    expect(decoded).not.toHaveProperty("order")
    expect(Object.keys(decoded)).not.toContain("__proto__")
  })

  it("decodes lines for experience highlights and booleans for doctorate/current", () => {
    const edu = new FormData()
    edu.set("isDoctorate", "on")
    expect(decodeEducationForm(edu).isDoctorate).toBe(true)
    expect(decodeEducationForm(new FormData()).isDoctorate).toBe(false)

    const exp = new FormData()
    exp.set("highlights", "Led UG AI lab\nBuilt curriculum\n\nLed UG AI lab")
    exp.set("isCurrent", "true")
    const decoded = decodeExperienceForm(exp)
    expect(decoded.highlights).toEqual(["Led UG AI lab", "Built curriculum"])
    expect(decoded.isCurrent).toBe(true)

    expect(decodeFaqForm(new FormData())).toEqual({
      question: "",
      answer: "",
      status: "",
    })
  })

  it("normalizes blank optional media FK strings to null and rejects bad UUIDs", () => {
    const base = {
      slug: "post",
      title: "Post",
      content: "Hello",
      status: "DRAFT",
    }
    expect(
      blogInputSchema.parse({ ...base, coverMediaId: "" }).coverMediaId
    ).toBeNull()
    expect(blogInputSchema.parse(base).coverMediaId).toBeNull()
    expect(
      blogInputSchema.safeParse({ ...base, coverMediaId: "not-a-uuid" }).success
    ).toBe(false)
  })

  it("reports clean field errors for missing/invalid experience dates", () => {
    const blankStart = experienceInputSchema.safeParse({
      role: "Associate Professor",
      organization: "PCET",
      startDate: "",
      endDate: null,
      isCurrent: true,
      status: "DRAFT",
    })
    expect(blankStart.success).toBe(false)
    if (!blankStart.success) {
      expect(flattenFieldErrors(blankStart.error)?.startDate?.[0]).toBe(
        "Start date is required"
      )
    }

    const currentWithEnd = experienceInputSchema.safeParse({
      role: "Associate Professor",
      organization: "PCET",
      startDate: "2022-06-01",
      endDate: "2023-01-01",
      isCurrent: true,
      status: "DRAFT",
    })
    expect(currentWithEnd.success).toBe(false)
    if (!currentWithEnd.success) {
      expect(flattenFieldErrors(currentWithEnd.error)?.endDate?.[0]).toBe(
        "Current roles cannot have an end date"
      )
    }

    const reversed = experienceInputSchema.safeParse({
      role: "Lecturer",
      organization: "PCET",
      startDate: "2020-01-01",
      endDate: "2019-01-01",
      isCurrent: false,
      status: "DRAFT",
    })
    expect(reversed.success).toBe(false)
    if (!reversed.success) {
      expect(flattenFieldErrors(reversed.error)?.endDate?.[0]).toBe(
        "End date cannot be before the start date"
      )
    }
  })

  it("rejects certification expiry before issue date", () => {
    const parsed = certificationInputSchema.safeParse({
      title: "AWS ML Specialty",
      issuer: "Amazon Web Services",
      issuedOn: "2024-05-01",
      expiresOn: "2023-05-01",
      status: "DRAFT",
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(flattenFieldErrors(parsed.error)?.expiresOn?.[0]).toBe(
        "Expiry date cannot be before the issue date"
      )
    }
  })
})

function makeMockModel<TRow extends { id: string }>(
  createdRow: TRow,
  existingRow: TRow | null = null
) {
  let lastWrittenData: Record<string, unknown> = {}
  return {
    get lastWrittenData() {
      return lastWrittenData
    },
    delegate: {
      findFirst: vi.fn(async (args?: { select?: unknown }) =>
        args?.select ? null : existingRow
      ),
      findUnique: vi.fn(async () =>
        existingRow ? { ...existingRow, ...lastWrittenData } : null
      ),
      findMany: vi.fn(async () => (existingRow ? [existingRow] : [])),
      count: vi.fn(async () => (existingRow ? 1 : 0)),
      groupBy: vi.fn(async () => []),
      aggregate: vi.fn(async () => ({ _max: { order: 4 } })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...createdRow,
        ...data,
      })),
      updateMany: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        lastWrittenData = data
        return { count: 1 }
      }),
      delete: vi.fn(async () => existingRow),
    },
  }
}

const BASE_BLOG_ROW: BlogRow = {
  id: ITEM_ID,
  slug: "research-notes",
  title: "Research notes",
  excerpt: "",
  content: "",
  tags: [],
  readingTime: 1,
  coverMediaId: null,
  publishedAt: null,
  status: "DRAFT",
  order: 0,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  deletedAt: null,
}

describe("Blog service (server-computed readingTime + publishedAt)", () => {
  it("computes readingTime on create and stamps publishedAt when published", async () => {
    const mock = makeMockModel(BASE_BLOG_ROW)
    const db = { blog: mock.delegate } as unknown as PrismaClient
    const created = await createBlog(
      ADMIN,
      {
        slug: "research-notes",
        title: "Research notes",
        content: Array(401).fill("word").join(" "),
        status: "PUBLISHED",
      },
      db,
      clock
    )
    expect(created.readingTime).toBe(3)
    expect(created.order).toBe(5)
    expect(created.publishedAt).toEqual(NOW)
  })

  it("recomputes readingTime on update and preserves original publishedAt", async () => {
    const originalPublishedAt = new Date("2025-06-01T00:00:00.000Z")
    const mock = makeMockModel(BASE_BLOG_ROW, {
      ...BASE_BLOG_ROW,
      status: "PUBLISHED",
      publishedAt: originalPublishedAt,
    })
    const db = { blog: mock.delegate } as unknown as PrismaClient
    const { before, after } = await updateBlog(
      ADMIN,
      ITEM_ID,
      {
        slug: "research-notes",
        title: "Research notes",
        content: "Updated short post",
        publishedAt: NOW, // ignored once already set
        status: "PUBLISHED",
      },
      db,
      clock
    )
    expect(before.readingTime).toBe(1)
    expect(after.readingTime).toBe(1)
    expect(mock.lastWrittenData.readingTime).toBe(1)
    expect(mock.lastWrittenData.publishedAt).toEqual(originalPublishedAt)
    expect(after.publishedAt).toEqual(originalPublishedAt)
  })
})

describe("Non-slug modules & confirmation labels", () => {
  it("creates FAQs without slug lookup and appends order", async () => {
    const row: FaqRow = {
      id: ITEM_ID,
      question: "Do you supervise PhD scholars?",
      answer: "Yes, in ML for healthcare.",
      status: "DRAFT",
      order: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      deletedAt: null,
    }
    const mock = makeMockModel(row)
    const db = { faq: mock.delegate } as unknown as PrismaClient
    const created = await createFaq(
      ADMIN,
      { question: row.question, answer: row.answer, status: "DRAFT" },
      db
    )
    expect(created.order).toBe(5)
    expect(mock.delegate.findFirst).not.toHaveBeenCalled()
    expect("publishedAt" in mock.lastWrittenData).toBe(false)
  })

  it("uses degree / role / question as hard-delete confirmation text", () => {
    const db = {} as PrismaClient
    expect(
      createEducationStore(db).getConfirmationText({
        degree: "Ph.D. in Computer Engineering",
      } as EducationRow)
    ).toBe("Ph.D. in Computer Engineering")
    expect(
      createExperienceStore(db).getConfirmationText({
        role: "Associate Professor",
      } as ExperienceRow)
    ).toBe("Associate Professor")
    expect(
      createFaqStore(db).getConfirmationText({
        question: "Do you take interns?",
      } as FaqRow)
    ).toBe("Do you take interns?")

    expect(() =>
      assertHardDeleteAllowed({
        entityLabel: "FAQ",
        status: "DRAFT",
        expectedTitle: "Do you take interns?",
        confirmTitle: "Do you take interns?",
      })
    ).toThrow(ServiceError)
    expect(() =>
      assertHardDeleteAllowed({
        entityLabel: "FAQ",
        status: "ARCHIVED",
        expectedTitle: "Do you take interns?",
        confirmTitle: "  Do you take interns?  ",
      })
    ).not.toThrow()
  })

  it("nulls endDate when updating an experience as current", async () => {
    const row: ExperienceRow = {
      id: ITEM_ID,
      role: "Associate Professor",
      organization: "PCET",
      department: null,
      location: null,
      employmentType: null,
      startDate: new Date("2022-06-01T00:00:00.000Z"),
      endDate: new Date("2024-01-01T00:00:00.000Z"),
      isCurrent: false,
      description: "",
      highlights: [],
      status: "PUBLISHED",
      order: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      deletedAt: null,
    }
    const mock = makeMockModel(row, row)
    const db = { experience: mock.delegate } as unknown as PrismaClient
    const { after } = await updateExperience(
      ADMIN,
      ITEM_ID,
      {
        role: row.role,
        organization: row.organization,
        startDate: "2022-06-01",
        endDate: null,
        isCurrent: true,
        status: "PUBLISHED",
      },
      db
    )
    expect(mock.lastWrittenData.endDate).toBeNull()
    expect(after.isCurrent).toBe(true)
    expect(after.endDate).toBeNull()
  })
})

describe("Public selectors", () => {
  it("listPublicSpecializations only selects published, non-deleted rows in order", async () => {
    const findMany = vi.fn(async () => [])
    const db = { specialization: { findMany } } as unknown as PrismaClient
    await listPublicSpecializations(db)
    expect(findMany).toHaveBeenCalledWith({
      where: { status: "PUBLISHED", deletedAt: null },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    })
  })
})
