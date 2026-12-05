import { describe, expect, it } from "vitest"
import {
  toBlog,
  toPublication,
  toSettings,
  toSpecialization,
  type BlogRow,
  type PublicationRow,
  type SettingsRow,
  type SpecializationRow,
} from "@workspace/db"
import {
  ALL_CACHE_TAGS,
  CACHE_TAGS,
  WORDS_PER_MINUTE,
  blogInputSchema,
  cacheTagsForModule,
  certificationInputSchema,
  experienceInputSchema,
  publicationInputSchema,
  readingTimeFromContent,
  slugSchema,
} from "@workspace/schemas"

const NOW = new Date("2026-01-01T00:00:00.000Z")
const ID = "11111111-1111-4111-8111-111111111111"

describe("readingTimeFromContent", () => {
  it("returns at least 1 minute for empty or whitespace-only content", () => {
    expect(readingTimeFromContent("")).toBe(1)
    expect(readingTimeFromContent("   \n\t  ")).toBe(1)
    expect(readingTimeFromContent("### **_bold_**")).toBe(1)
  })

  it("computes max(1, ceil(words / 200))", () => {
    const words = (n: number) =>
      Array.from({ length: n }, () => "word").join(" ")
    expect(readingTimeFromContent(words(1))).toBe(1)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE))).toBe(1)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE + 1))).toBe(2)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE * 2))).toBe(2)
    expect(readingTimeFromContent(words(WORDS_PER_MINUTE * 2 + 1))).toBe(3)
  })

  it("strips fenced code blocks and HTML tags before counting prose words", () => {
    const html = "<p>one two</p>\n```ts\nconst x = 1\nconst y = 2\n```\nthree"
    expect(readingTimeFromContent(html)).toBe(1)
  })
})

describe("slugSchema", () => {
  it("trims and lowercases valid slugs", () => {
    expect(slugSchema.parse("  Dengue-Prediction-2023 ")).toBe(
      "dengue-prediction-2023"
    )
  })

  it.each([
    "",
    "has space",
    "-leading",
    "trailing-",
    "double--hyphen",
    "under_score",
  ])("rejects invalid slug %j", (value) => {
    expect(slugSchema.safeParse(value).success).toBe(false)
  })
})

describe("content input schemas", () => {
  it("applies publication defaults and converts empty optional fields to null", () => {
    const parsed = publicationInputSchema.parse({
      slug: "dengue-ensemble-2023",
      title: "Optimized ensemble classifiers for dengue fever prediction",
      venue: "Biomedical Signal Processing and Control",
      year: "2023",
      publisher: "",
      url: "",
      scholarUrl: "https://scholar.google.com/scholar?q=test",
      publishedAt: "",
    })
    expect(parsed).toMatchObject({
      year: 2023,
      type: "JOURNAL",
      status: "DRAFT",
      authors: [],
      topics: [],
      publisher: null,
      url: null,
      publishedAt: null,
      isReview: false,
    })
  })

  it("rejects non-https publication links", () => {
    expect(
      publicationInputSchema.safeParse({
        slug: "unsafe",
        title: "Title",
        venue: "Venue",
        year: 2024,
        url: "javascript:alert(1)",
      }).success
    ).toBe(false)
  })

  it("defaults blog inputs to DRAFT with empty arrays and nullable cover", () => {
    const parsed = blogInputSchema.parse({
      slug: "hello-world",
      title: "Hello",
    })
    expect(parsed).toMatchObject({
      status: "DRAFT",
      tags: [],
      coverMediaId: null,
      publishedAt: null,
      excerpt: "",
      content: "",
    })
  })

  it("enforces experience date ordering and current-role invariants", () => {
    const base = {
      role: "Associate Professor & Head",
      organization: "AIKTC",
      startDate: "2023-01-01",
    }
    expect(
      experienceInputSchema.parse({ ...base, isCurrent: true, endDate: "" })
        .endDate
    ).toBeNull()
    expect(
      experienceInputSchema.safeParse({
        ...base,
        isCurrent: true,
        endDate: "2025-01-01",
      }).success
    ).toBe(false)
    expect(
      experienceInputSchema.safeParse({
        ...base,
        endDate: "2022-01-01",
      }).success
    ).toBe(false)
    expect(
      experienceInputSchema.safeParse({
        ...base,
        endDate: "2024-06-01",
      }).success
    ).toBe(true)
  })

  it("rejects certifications expiring before their issue date", () => {
    const base = { title: "NPTEL ML", issuer: "NPTEL" }
    expect(
      certificationInputSchema.safeParse({
        ...base,
        issuedOn: "2024-05-01",
        expiresOn: "2024-04-01",
      }).success
    ).toBe(false)
    expect(
      certificationInputSchema.safeParse({
        ...base,
        issuedOn: "2024-05-01",
        expiresOn: "2027-05-01",
      }).success
    ).toBe(true)
  })
})

describe("content row mappers", () => {
  it("maps Settings singleton rows", () => {
    const row: SettingsRow = {
      key: "default",
      seoTitle: "Dr. Salim G. Shaikh",
      seoDescription: "Academic portfolio",
      ogImageMediaId: null,
      siteUrl: "https://salimshaikh.example.com",
      analyticsId: null,
      status: "PUBLISHED",
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    }
    expect(toSettings(row)).toEqual(row)
  })

  it("maps Publication rows preserving scalar lists", () => {
    const row: PublicationRow = {
      id: ID,
      slug: "dengue-2023",
      title: "Dengue prediction",
      venue: "BSPC",
      publisher: "Elsevier",
      type: "JOURNAL",
      year: 2023,
      authors: ["Dr. Salim G. Shaikh"],
      topics: ["Dengue Prediction"],
      abstract: null,
      doi: null,
      url: null,
      scholarUrl: "https://scholar.google.com/scholar?q=dengue",
      isReview: false,
      publishedAt: NOW,
      status: "PUBLISHED",
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    }
    expect(toPublication(row).topics).toEqual(["Dengue Prediction"])
  })

  it("maps Specialization and Blog rows", () => {
    const spec: SpecializationRow = {
      id: ID,
      slug: "dengue-prediction",
      eyebrow: "Healthcare ML",
      title: "Dengue Prediction",
      description: "Ensemble classifiers",
      icon: "heart-pulse",
      visual: "ensemble",
      tags: ["ML"],
      wide: true,
      flagship: true,
      status: "PUBLISHED",
      order: 1,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    }
    expect(toSpecialization(spec).icon).toBe("heart-pulse")

    const blog: BlogRow = {
      id: ID,
      slug: "ml-healthcare",
      title: "ML in Healthcare",
      excerpt: "",
      content: "",
      tags: ["Healthcare"],
      readingTime: 3,
      coverMediaId: null,
      publishedAt: null,
      status: "DRAFT",
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    }
    expect(toBlog(blog).readingTime).toBe(3)
  })
})

describe("cache tag registry", () => {
  it("contains the 14 locked unique cache tags", () => {
    expect(ALL_CACHE_TAGS).toHaveLength(14)
    expect(new Set(ALL_CACHE_TAGS).size).toBe(14)
    expect(CACHE_TAGS.home).toBe("public:home")
  })

  it("invalidates both the module tag and public:home", () => {
    expect(cacheTagsForModule("publications")).toEqual([
      "publications",
      "public:home",
    ])
    expect(cacheTagsForModule("media")).toEqual(["media", "public:home"])
  })
})
