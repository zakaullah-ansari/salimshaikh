import type { MetadataRoute } from "next"

import { getPublicHome } from "@/lib/public/queries"

export const revalidate = 300

/** Allow everything public; keep admin/auth/API surfaces out of the index. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const home = await getPublicHome()
  const base = home.seo.siteUrl.replace(/\/+$/u, "")
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/login", "/api"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  }
}
