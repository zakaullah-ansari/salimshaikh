import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"

import { AuthorByline, PlainText } from "@/components/public/listing"
import { getCachedPublicBlogBySlug, getPublicHome } from "@/lib/public/queries"
import {
  buildRouteMetadata,
  buildWritingJsonLd,
  serializeJsonLd,
} from "@/lib/public/seo"
import {
  formatIsoDayMonthYear,
  plainTextExcerpt,
} from "@/lib/public/view-model"

export const revalidate = 300

interface BlogPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: BlogPageProps): Promise<Metadata> {
  const { slug } = await params
  const [home, blog] = await Promise.all([
    getPublicHome(),
    getCachedPublicBlogBySlug(slug),
  ])
  if (!blog) {
    return {
      title: "Post not found",
      robots: { index: false, follow: false },
    }
  }
  return buildRouteMetadata({
    title: blog.title,
    description:
      plainTextExcerpt(blog.excerpt, 200) ||
      plainTextExcerpt(blog.content, 200),
    path: `/blogs/${blog.slug}`,
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: blog.cover ?? home.seo.ogImage,
    type: "article",
    publishedTime: blog.publishedAt,
    modifiedTime: blog.updatedAt,
    tags: blog.tags,
  })
}

export default async function BlogDetailPage({ params }: BlogPageProps) {
  const { slug } = await params
  const [home, blog] = await Promise.all([
    getPublicHome(),
    getCachedPublicBlogBySlug(slug),
  ])
  if (!blog) {
    notFound()
  }

  const publishedLabel = formatIsoDayMonthYear(blog.publishedAt)
  const jsonLd = buildWritingJsonLd("BlogPosting", {
    siteUrl: home.seo.siteUrl,
    personName: home.profile.name,
    path: `/blogs/${blog.slug}`,
    title: blog.title,
    summary: blog.excerpt,
    content: blog.content,
    tags: blog.tags,
    imageUrl: blog.cover?.url ?? home.seo.ogImage?.url ?? null,
    publishedAt: blog.publishedAt,
    updatedAt: blog.updatedAt,
    timeRequired:
      blog.readingTime > 0 ? `PT${Math.round(blog.readingTime)}M` : null,
  })

  return (
    <article aria-labelledby="page-heading" className="relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className="relative overflow-hidden border-b border-foreground/5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -start-40 -top-1/4 size-[520px] rounded-full bg-primary/5 blur-3xl"
        />
        <div className="relative mx-auto w-full max-w-4xl px-4 pt-10 pb-10 sm:px-6 sm:pt-14 sm:pb-14">
          <Link
            href="/blogs"
            className="inline-flex items-center gap-2 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            All posts
          </Link>
          <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-primary-strong uppercase">
            Blog
          </p>
          <h1
            id="page-heading"
            className="mt-3 font-heading text-3xl/tight font-semibold tracking-tight text-balance text-foreground sm:text-5xl/tight"
          >
            {blog.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {publishedLabel && (
              <time dateTime={blog.publishedAt ?? undefined}>
                {publishedLabel}
              </time>
            )}
            <span>{blog.readingTime} min read</span>
            <span>{home.profile.name}</span>
          </div>
          {blog.tags.length > 0 && (
            <ul
              aria-label="Tags"
              className="mt-4 flex flex-wrap items-center gap-2"
            >
              {blog.tags.map((tag) => (
                <li key={tag}>
                  <Badge variant="secondary">{tag}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        {blog.cover && (
          // eslint-disable-next-line @next/next/no-img-element -- dynamic R2 URLs; mirrors media-thumb convention
          <img
            src={blog.cover.url}
            alt={blog.cover.alt}
            loading="eager"
            decoding="async"
            width={blog.cover.width ?? undefined}
            height={blog.cover.height ?? undefined}
            className="mb-10 aspect-[16/9] w-full rounded-3xl object-cover ring-1 ring-foreground/10"
          />
        )}
        {blog.excerpt && (
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            {blog.excerpt}
          </p>
        )}
        <PlainText text={blog.content} className="mt-6 space-y-5 text-[17px]" />

        <AuthorByline profile={home.profile} />
      </div>
    </article>
  )
}
