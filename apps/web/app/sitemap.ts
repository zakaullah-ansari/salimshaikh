import type { MetadataRoute } from "next"

import {
  getCachedPublicArticles,
  getCachedPublicBlogs,
  getPublicHome,
} from "@/lib/public/queries"

/**
 * Public sitemap. Detail entries are emitted only for PUBLISHED rows
 * (drafts/trashed slugs never leak). Rendered per-request from the
 * tag-scoped public selectors, so admin publishes are reflected in the
 * very next crawl; DB failures degrade to the static route set.
 */
export const dynamic = "force-dynamic"

const STATIC_PATHS = [
  "/",
  "/articles",
  "/blogs",
  "/experience",
  "/achievements",
  "/certifications",
] as const

/**
 * Entries: the static route set plus every PUBLISHED article/blog detail.
 * Drafts and trashed rows never appear.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const home = await getPublicHome()
  const base = home.seo.siteUrl.replace(/\/+$/u, "")
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: path === "/" ? base : `${base}${path}`,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }))

  const [articles, blogs] = await Promise.all([
    getCachedPublicArticles(),
    getCachedPublicBlogs(),
  ])
  for (const article of articles) {
    entries.push({
      url: `${base}/articles/${article.slug}`,
      lastModified: article.updatedAt ?? article.publishedAt ?? undefined,
      changeFrequency: "monthly",
      priority: 0.6,
    })
  }
  for (const blog of blogs) {
    entries.push({
      url: `${base}/blogs/${blog.slug}`,
      lastModified: blog.updatedAt ?? blog.publishedAt ?? undefined,
      changeFrequency: "monthly",
      priority: 0.6,
    })
  }
  return entries
}
