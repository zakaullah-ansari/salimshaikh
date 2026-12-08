import type { Metadata } from "next"

import type { PublicHomeView } from "./view-model"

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
      card: ogImages ? "summary_large_image" : "summary",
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

export function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}
