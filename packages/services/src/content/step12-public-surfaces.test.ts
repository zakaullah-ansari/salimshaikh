import { describe, expect, it } from "vitest"

import {
  formatExperienceRange,
  formatIsoDayMonthYear,
  formatIsoMonthYear,
  plainTextExcerpt,
} from "../../../../apps/web/lib/public/view-model"
import {
  buildItemListJsonLd,
  buildRouteMetadata,
  buildWritingJsonLd,
  serializeJsonLd,
} from "../../../../apps/web/lib/public/seo"

const BASE = "https://salim.example"

describe("Step 12 route metadata", () => {
  it("emits absolute canonical, og:url and large-image Twitter card", () => {
    const md = buildRouteMetadata({
      title: "Articles",
      description: "Scholarly essays and technical articles.",
      path: "/articles",
      siteUrl: `${BASE}/`,
      siteName: "Dr. Salim G. Shaikh",
    })
    expect(md.alternates?.canonical).toBe("/articles")
    expect(md.metadataBase?.toString()).toBe(`${BASE}/`)
    expect(md.openGraph).toMatchObject({
      url: `${BASE}/articles`,
      type: "website",
      siteName: "Dr. Salim G. Shaikh",
      locale: "en_IN",
    })
    expect(md.openGraph?.images).toBeUndefined()
    expect(md.twitter).toMatchObject({ card: "summary_large_image" })
  })

  it("trims trailing slashes when composing absolute URLs", () => {
    const md = buildRouteMetadata({
      title: "Blog",
      description: "Notes.",
      path: "/blogs",
      siteUrl: `${BASE}/`,
      siteName: "Dr. Salim G. Shaikh",
    })
    expect((md.openGraph as { url: string } | undefined)?.url).toBe(
      `${BASE}/blogs`
    )
  })

  it("article routes carry published/modified times, tags, authors and image", () => {
    const md = buildRouteMetadata({
      title: "Wearable Health Monitoring",
      description: "A systematic review.",
      path: "/articles/wearable-health-monitoring",
      siteUrl: BASE,
      siteName: "Dr. Salim G. Shaikh",
      image: {
        url: "https://media.example.com/cover.png",
        alt: "Cover art",
        width: 1200,
        height: 630,
      },
      type: "article",
      publishedTime: "2026-11-01T00:00:00.000Z",
      modifiedTime: "2026-12-01T00:00:00.000Z",
      tags: ["IoT", "Wearables"],
    })
    expect(md.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-11-01T00:00:00.000Z",
      modifiedTime: "2026-12-01T00:00:00.000Z",
      tags: ["IoT", "Wearables"],
      authors: ["Dr. Salim G. Shaikh"],
    })
    expect(md.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["https://media.example.com/cover.png"],
    })
  })
})

describe("Step 12 JSON-LD builders", () => {
  it("buildWritingJsonLd emits an HTML-safe Article with ≤110-char headline", () => {
    const jsonLd = buildWritingJsonLd("Article", {
      siteUrl: BASE,
      personName: "Dr. Salim G. Shaikh",
      path: "/articles/test-essay",
      title: `<Angle> ${"word ".repeat(40)}`,
      summary: "A verified summary.",
      content: "Body copy",
      tags: ["ML", "Healthcare"],
      imageUrl: "https://media.example.com/cover.png",
      publishedAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    })
    expect(jsonLd["@type"]).toBe("Article")
    expect(jsonLd["@context"]).toBe("https://schema.org")
    expect(String(jsonLd.headline).length).toBeLessThanOrEqual(110)
    expect(jsonLd.url).toBe(`${BASE}/articles/test-essay`)
    expect(jsonLd.image).toEqual(["https://media.example.com/cover.png"])
    expect(jsonLd.author).toMatchObject({
      "@type": "Person",
      name: "Dr. Salim G. Shaikh",
      url: BASE,
    })
    expect(jsonLd.keywords).toBe("ML, Healthcare")
    expect(jsonLd.datePublished).toBe("2026-11-01T00:00:00.000Z")
    const html = serializeJsonLd(jsonLd)
    expect(html).not.toContain("<Angle>")
    expect(html).toContain("\\u003c")
  })

  it("buildWritingJsonLd emits BlogPosting with optional timeRequired only", () => {
    const withTime = buildWritingJsonLd("BlogPosting", {
      siteUrl: BASE,
      personName: "Dr. Salim G. Shaikh",
      path: "/blogs/pilot",
      title: "Pilot post",
      timeRequired: "PT4M",
    })
    expect(withTime["@type"]).toBe("BlogPosting")
    expect(withTime.timeRequired).toBe("PT4M")
    expect(withTime).not.toHaveProperty("description")
    expect(withTime).not.toHaveProperty("image")
    expect(withTime).not.toHaveProperty("datePublished")

    const minimal = buildWritingJsonLd("BlogPosting", {
      siteUrl: BASE,
      personName: "Dr. Salim G. Shaikh",
      path: "/blogs/pilot",
      title: "Pilot post",
    })
    expect(minimal).not.toHaveProperty("timeRequired")
  })

  it("buildItemListJsonLd numbers positions from 1 with absolute URLs", () => {
    const jsonLd = buildItemListJsonLd({
      name: "Articles",
      siteUrl: `${BASE}/`,
      path: "/articles",
      items: [
        { name: "First", path: "/articles/first" },
        { name: "Second", path: "/articles/second" },
      ],
    })
    expect(jsonLd["@type"]).toBe("ItemList")
    expect(jsonLd.numberOfItems).toBe(2)
    expect(jsonLd.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "First",
        url: `${BASE}/articles/first`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Second",
        url: `${BASE}/articles/second`,
      },
    ])
  })
})

describe("Step 12 pure view-model helpers", () => {
  it("plainTextExcerpt collapses whitespace and trims at a word boundary", () => {
    expect(
      plainTextExcerpt("  Hello   world\n\t this   is a test  ", 200)
    ).toBe("Hello world this is a test")
    const long = "word ".repeat(60).trim()
    const out = plainTextExcerpt(long, 50)
    expect(out.endsWith("…")).toBe(true)
    expect(out.length).toBeLessThanOrEqual(51)
    expect(out.slice(0, -1)).not.toMatch(/\s$/u)
  })

  it("formatIsoMonthYear / formatIsoDayMonthYear tolerate bad input", () => {
    expect(formatIsoMonthYear("2026-05-15T00:00:00.000Z")).toBe("May 2026")
    expect(formatIsoDayMonthYear("2026-05-15T00:00:00.000Z")).toBe(
      "15 May 2026"
    )
    expect(formatIsoMonthYear("garbage")).toBeNull()
    expect(formatIsoDayMonthYear("")).toBeNull()
    expect(formatIsoMonthYear(null)).toBeNull()
  })

  it("formatExperienceRange prefers Present for current roles", () => {
    expect(formatExperienceRange("2023-06-01T00:00:00.000Z", null, true)).toBe(
      "June 2023 — Present"
    )
    expect(
      formatExperienceRange(
        "2020-01-01T00:00:00.000Z",
        "2023-06-01T00:00:00.000Z",
        false
      )
    ).toBe("January 2020 — June 2023")
    expect(formatExperienceRange("2020-01-01T00:00:00.000Z", null, false)).toBe(
      "January 2020 — Present"
    )
    expect(formatExperienceRange("nonsense", null, false)).toBe("")
  })
})
