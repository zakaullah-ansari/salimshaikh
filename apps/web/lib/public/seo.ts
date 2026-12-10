import type { Metadata } from "next"

import {
  plainTextExcerpt,
  type PublicHomeView,
  type PublicImageRef,
} from "./view-model"

const BASE_KEYWORDS = [
  "Machine Learning",
  "Dengue Prediction",
  "Healthcare Recommender Systems",
  "Ensemble Classifiers",
  "Vector-Borne Disease",
] as const

function uniqueStrings(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const trimmed = value.trim()
    const key = trimmed.toLowerCase()
    if (!trimmed || seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
  }
  return out
}

function shortNameForms(fullName: string): string[] {
  // "Dr. Salim G. Shaikh" → ["Salim G. Shaikh", "Salim Shaikh"]
  const withoutHonorific = fullName
    .trim()
    .replace(/^(?:dr|prof|professor)\.?\s+/i, "")
  const parts = withoutHonorific.split(/\s+/).filter(Boolean)
  const forms = [withoutHonorific]
  if (parts.length > 2) {
    forms.push(`${parts[0]} ${parts[parts.length - 1]}`)
  }
  return uniqueStrings(forms.filter(Boolean))
}

function postalAddressFromLocation(location: string): Record<string, string> {
  const parts = location
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) return {}
  const address: Record<string, string> = {
    addressLocality: parts[0]!,
  }
  if (parts.length >= 3) {
    address.addressRegion = parts[parts.length - 2]!
  }
  const country = parts[parts.length - 1]!
  if (parts.length >= 2) {
    address.addressCountry = /^india$/i.test(country) ? "IN" : country
  }
  return address
}

export function buildPublicKeywords(home: PublicHomeView): string[] {
  return uniqueStrings([
    ...shortNameForms(home.profile.name),
    home.profile.institutionShort,
    home.profile.departmentShort,
    ...BASE_KEYWORDS,
    ...home.researchAreas.map((area) => area.title),
    ...home.publications.flatMap((pub) => pub.topics),
  ])
}

export function buildPublicMetadata(home: PublicHomeView): Metadata {
  const { profile, seo } = home
  const ogImages = seo.ogImage
    ? [
        {
          url: seo.ogImage.url,
          alt: seo.ogImage.alt,
          ...(seo.ogImage.width ? { width: seo.ogImage.width } : {}),
          ...(seo.ogImage.height ? { height: seo.ogImage.height } : {}),
        },
      ]
    : undefined

  return {
    metadataBase: new URL(seo.siteUrl),
    title: { absolute: seo.title },
    description: seo.description,
    keywords: buildPublicKeywords(home),
    authors: [{ name: profile.name }],
    creator: profile.name,
    alternates: { canonical: "/" },
    openGraph: {
      type: "profile",
      url: seo.siteUrl,
      title: seo.title,
      description: seo.description,
      siteName: profile.name,
      locale: "en_IN",
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      // The root `twitter-image` convention always supplies a 1200×630 image,
      // so a large card renders even when no bespoke image is configured.
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      ...(ogImages ? { images: ogImages.map((img) => img.url) } : {}),
    },
    robots: {
      index: true,
      follow: true,
    },
  }
}

/**
 * Schema.org `Person` built exclusively from verified/published fields.
 * `sameAs` includes only http(s) profile links (never `mailto:` or scoped
 * search URLs presented as canonical identities).
 */
export function buildPersonJsonLd(
  home: PublicHomeView
): Record<string, unknown> {
  const { profile, seo } = home
  const honorific = /^(dr|prof|professor)\.?(?=\s)/i.exec(profile.name)?.[0]
  const sameAs = uniqueStrings(
    home.socialLinks
      .filter((link) => /^https:\/\//i.test(link.href))
      .filter((link) => {
        try {
          const url = new URL(link.href)
          const isScholarSearch =
            url.hostname === "scholar.google.com" && url.pathname === "/scholar"
          const isLinkedInSearch =
            /(^|\.)linkedin\.com$/i.test(url.hostname) &&
            /^\/(search|pub\/dir)\b/.test(url.pathname)
          return !isScholarSearch && !isLinkedInSearch
        } catch {
          return false
        }
      })
      .map((link) => link.href)
  )
  const alumniOf = uniqueStrings(
    home.education.map((item) => item.institution)
  ).map((name) => ({
    "@type": "CollegeOrUniversity",
    name,
  }))
  const knowsAbout = uniqueStrings([
    ...home.researchAreas.map((area) => area.title),
    ...home.publications.flatMap((pub) => pub.topics),
  ])
  const image = profile.avatar?.url ?? seo.ogImage?.url ?? null

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": personJsonLdId(seo.siteUrl),
    name: profile.name,
    url: seo.siteUrl,
    ...(honorific
      ? { honorificPrefix: honorific.replace(/\.$/, "") + "." }
      : {}),
    jobTitle: profile.role,
    description: profile.introduction,
    ...(image ? { image } : {}),
    ...(profile.email ? { email: `mailto:${profile.email}` } : {}),
    worksFor: {
      "@type": "CollegeOrUniversity",
      name: profile.institution,
      department: {
        "@type": "Organization",
        name: profile.department,
      },
      address: {
        "@type": "PostalAddress",
        ...postalAddressFromLocation(profile.location),
      },
    },
    alumniOf,
    knowsAbout,
    // Scoped searches remain clickable UI links, not canonical `sameAs` IDs.
    ...(sameAs.length > 0 ? { sameAs } : {}),
  }
}

/** Stable node id so other JSON-LD blocks can reference the same `Person`. */
export function personJsonLdId(siteUrl: string): string {
  return `${siteUrl.replace(/\/+$/u, "")}/#person`
}

function normalizePersonName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^(?:dr|prof|professor)\.?\s+/i, "")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Spellings under which the site owner appears in author lists:
 * "Salim G. Shaikh", "Salim Shaikh", "S. G. Shaikh", "SG Shaikh", "Shaikh, S. G."…
 */
function ownerNameForms(fullName: string): Set<string> {
  const parts = normalizePersonName(fullName).split(" ").filter(Boolean)
  const forms = new Set(shortNameForms(fullName).map(normalizePersonName))
  if (parts.length >= 2) {
    const last = parts[parts.length - 1]!
    const initials = parts.slice(0, -1).map((part) => part[0]!)
    forms.add(`${initials.join(" ")} ${last}`)
    forms.add(`${initials.join("")} ${last}`)
    forms.add(`${last} ${initials.join(" ")}`)
    forms.add(`${last} ${initials.join("")}`)
  }
  return forms
}

function isScholarSearchUrl(href: string): boolean {
  try {
    const url = new URL(href)
    return url.hostname === "scholar.google.com" && url.pathname === "/scholar"
  } catch {
    return false
  }
}

/**
 * Schema.org `ScholarlyArticle` graph for the home page's publications, built
 * only from verified fields. The owner is linked by `@id` to the site-wide
 * `Person` node; listed co-authors are named as-is (never invented), and the
 * owner is only linked when an author entry matches one of their name forms.
 * Scoped Scholar *search* URLs are never presented as the article's `url`.
 */
export function buildScholarlyArticlesJsonLd(
  home: PublicHomeView
): Record<string, unknown> | null {
  if (home.publications.length === 0) return null
  const personRef = { "@id": personJsonLdId(home.seo.siteUrl) }
  const ownerForms = ownerNameForms(home.profile.name)

  const graph = home.publications.map((pub) => {
    const author =
      pub.authors && pub.authors.length > 0
        ? pub.authors.map((name) =>
            ownerForms.has(normalizePersonName(name))
              ? personRef
              : { "@type": "Person", name }
          )
        : [personRef]
    const doiUrl = pub.doi ? `https://doi.org/${pub.doi}` : null
    const recordUrl =
      doiUrl ?? (isScholarSearchUrl(pub.scholarUrl) ? null : pub.scholarUrl)

    return {
      "@type": "ScholarlyArticle",
      headline: plainTextExcerpt(pub.title, 110),
      name: pub.title,
      author,
      datePublished: String(pub.year),
      isPartOf: { "@type": "CreativeWork", name: pub.venue },
      ...(pub.publisher
        ? { publisher: { "@type": "Organization", name: pub.publisher } }
        : {}),
      ...(pub.isReview ? { genre: "Review article" } : {}),
      ...(pub.topics.length > 0 ? { keywords: pub.topics.join(", ") } : {}),
      ...(recordUrl ? { url: recordUrl } : {}),
      ...(pub.doi
        ? {
            sameAs: doiUrl,
            identifier: {
              "@type": "PropertyValue",
              propertyID: "DOI",
              value: pub.doi,
            },
          }
        : {}),
    }
  })

  return { "@context": "https://schema.org", "@graph": graph }
}

export function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}

// ── Step 12 — per-route metadata & JSON-LD for public collection pages ──────

function trimBaseUrl(siteUrl: string): string {
  return siteUrl.replace(/\/+$/u, "")
}

export interface RouteMetadataInput {
  /** Page-specific title (root layout applies the `%s — {name}` template). */
  title: string
  description: string
  /** Canonical path, e.g. `/articles` or `/articles/${slug}`. */
  path: string
  siteUrl: string
  /** Person's display name (Open Graph `site_name` + article `authors`). */
  siteName: string
  /** Cover or site-wide OG image; omit to fall back to the root default OG. */
  image?: PublicImageRef | null
  type?: "website" | "article"
  publishedTime?: string | null
  modifiedTime?: string | null
  tags?: readonly string[]
}

/**
 * Shared canonical/OG/Twitter metadata for the public collection routes.
 * Omitting `image` lets the root `opengraph-image`/`twitter-image` conventions
 * supply the verified-baseline 1200×630 default instead of a broken card.
 */
export function buildRouteMetadata(input: RouteMetadataInput): Metadata {
  const base = trimBaseUrl(input.siteUrl)
  const url = `${base}${input.path}`
  const image = input.image ?? null
  const images = image
    ? [
        {
          url: image.url,
          alt: image.alt,
          ...(image.width ? { width: image.width } : {}),
          ...(image.height ? { height: image.height } : {}),
        },
      ]
    : undefined
  const isArticle = input.type === "article"

  return {
    metadataBase: new URL(base),
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: isArticle ? "article" : "website",
      url,
      title: input.title,
      description: input.description,
      siteName: input.siteName,
      locale: "en_IN",
      ...(images ? { images } : {}),
      ...(isArticle
        ? {
            ...(input.publishedTime
              ? { publishedTime: input.publishedTime }
              : {}),
            ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
            ...(input.tags && input.tags.length > 0
              ? { tags: [...input.tags] }
              : {}),
            authors: [input.siteName],
          }
        : {}),
    },
    twitter: {
      // The root `twitter-image` convention supplies a 1200×630 default,
      // so the large card renders even without a bespoke image.
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      ...(images ? { images: images.map((img) => img.url) } : {}),
    },
    robots: {
      index: true,
      follow: true,
    },
  }
}

/** `ItemList` for the public collection index pages (empty lists are omitted). */
export function buildItemListJsonLd(input: {
  name: string
  siteUrl: string
  path: string
  items: readonly { name: string; path: string }[]
}): Record<string, unknown> {
  const base = trimBaseUrl(input.siteUrl)
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    numberOfItems: input.items.length,
    itemListElement: input.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: `${base}${item.path}`,
    })),
  }
}

export interface WritingJsonLdInput {
  siteUrl: string
  personName: string
  /** Canonical path of the detail page, e.g. `/articles/my-essay`. */
  path: string
  title: string
  summary?: string | null
  content?: string | null
  tags?: readonly string[]
  imageUrl?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
  /** Blog only — ISO-8601 duration hint, e.g. `PT4M`. */
  timeRequired?: string | null
}

/**
 * Schema.org `Article` / `BlogPosting` built only from published, authored
 * fields — no fabricated `wordCount`, `backPage` or external `publisher`.
 */
export function buildWritingJsonLd(
  kind: "Article" | "BlogPosting",
  input: WritingJsonLdInput
): Record<string, unknown> {
  const base = trimBaseUrl(input.siteUrl)
  const url = `${base}${input.path}`
  const description =
    plainTextExcerpt(input.summary ?? "", 300) ||
    plainTextExcerpt(input.content ?? "", 300)
  return {
    "@context": "https://schema.org",
    "@type": kind,
    headline: plainTextExcerpt(input.title, 110),
    ...(description ? { description } : {}),
    ...(input.imageUrl ? { image: [input.imageUrl] } : {}),
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    isPartOf: {
      "@type": "WebSite",
      name: input.personName,
      url: base,
    },
    author: {
      "@type": "Person",
      name: input.personName,
      url: base,
    },
    ...(input.publishedAt ? { datePublished: input.publishedAt } : {}),
    ...(input.updatedAt ? { dateModified: input.updatedAt } : {}),
    ...(input.tags && input.tags.length > 0
      ? { keywords: input.tags.join(", ") }
      : {}),
    ...(input.timeRequired ? { timeRequired: input.timeRequired } : {}),
  }
}
