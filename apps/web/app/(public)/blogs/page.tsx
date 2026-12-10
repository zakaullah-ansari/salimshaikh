import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRightIcon, PenLineIcon } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"

import {
  EmptyCollectionState,
  ListingContainer,
  PublicPageHeader,
} from "@/components/public/listing"
import { getCachedPublicBlogs, getPublicHome } from "@/lib/public/queries"
import {
  buildItemListJsonLd,
  buildRouteMetadata,
  serializeJsonLd,
} from "@/lib/public/seo"
import { formatIsoMonthYear } from "@/lib/public/view-model"

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const home = await getPublicHome()
  return buildRouteMetadata({
    title: "Blog",
    description: `Notes and essays by ${home.profile.name} on ${home.profile.tagline} — methods, tools, teaching notes and research practice.`,
    path: "/blogs",
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: home.seo.ogImage,
  })
}

export default async function BlogsPage() {
  const [home, blogs] = await Promise.all([
    getPublicHome(),
    getCachedPublicBlogs(),
  ])
  const listJsonLd =
    blogs.length > 0
      ? buildItemListJsonLd({
          name: "Blog",
          siteUrl: home.seo.siteUrl,
          path: "/blogs",
          items: blogs.map((blog) => ({
            name: blog.title,
            path: `/blogs/${blog.slug}`,
          })),
        })
      : null

  return (
    <section aria-labelledby="page-heading">
      {listJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(listJsonLd) }}
        />
      )}
      <PublicPageHeader
        eyebrow="Writing"
        title="Blog"
        description="Shorter notes on research practice, teaching, tools and the machine-learning-for-healthcare workflow."
      />
      <ListingContainer>
        {blogs.length === 0 ? (
          <EmptyCollectionState
            icon={PenLineIcon}
            title="No posts published yet"
            hint="Blog posts appear here once published from the admin console. Longer-form essays live under Articles, and papers under Publications."
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {blogs.map((blog) => {
              const published = formatIsoMonthYear(blog.publishedAt)
              return (
                <li key={blog.id} className="flex">
                  <article className="flex h-full w-full flex-col overflow-hidden rounded-3xl bg-card shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-md">
                    {blog.cover && (
                      // eslint-disable-next-line @next/next/no-img-element -- dynamic R2 URLs; mirrors media-thumb convention
                      <img
                        src={blog.cover.url}
                        alt={blog.cover.alt}
                        loading="lazy"
                        decoding="async"
                        width={blog.cover.width ?? undefined}
                        height={blog.cover.height ?? undefined}
                        className="h-44 w-full object-cover"
                      />
                    )}
                    <div className="flex grow flex-col gap-3 p-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {published && (
                          <time dateTime={blog.publishedAt ?? undefined}>
                            {published}
                          </time>
                        )}
                        <span>{blog.readingTime} min read</span>
                        {blog.tags.slice(0, 2).map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="max-w-40"
                          >
                            <span className="truncate">{tag}</span>
                          </Badge>
                        ))}
                      </div>
                      <h2 className="font-heading text-lg leading-snug font-semibold text-balance text-foreground">
                        <Link
                          href={`/blogs/${blog.slug}`}
                          className="rounded-sm transition-colors outline-none hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {blog.title}
                        </Link>
                      </h2>
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {blog.excerpt}
                      </p>
                      <Link
                        href={`/blogs/${blog.slug}`}
                        className="mt-auto inline-flex items-center gap-1.5 rounded-full pt-2 text-sm font-medium text-primary-strong transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Read post
                        <ArrowRightIcon className="size-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </ListingContainer>
    </section>
  )
}
