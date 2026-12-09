import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon, ArrowUpRightIcon } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"

import { AuthorByline, PlainText } from "@/components/public/listing"
import {
  getCachedPublicArticleBySlug,
  getPublicHome,
} from "@/lib/public/queries"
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

interface ArticlePageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params
  const [home, article] = await Promise.all([
    getPublicHome(),
    getCachedPublicArticleBySlug(slug),
  ])
  if (!article) {
    return {
      title: "Article not found",
      robots: { index: false, follow: false },
    }
  }
  return buildRouteMetadata({
    title: article.title,
    description:
      plainTextExcerpt(article.summary, 200) ||
      plainTextExcerpt(article.content, 200),
    path: `/articles/${article.slug}`,
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: article.cover ?? home.seo.ogImage,
    type: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
    tags: article.tags,
  })
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { slug } = await params
  const [home, article] = await Promise.all([
    getPublicHome(),
    getCachedPublicArticleBySlug(slug),
  ])
  if (!article) {
    notFound()
  }

  const publishedLabel = formatIsoDayMonthYear(article.publishedAt)
  const jsonLd = buildWritingJsonLd("Article", {
    siteUrl: home.seo.siteUrl,
    personName: home.profile.name,
    path: `/articles/${article.slug}`,
    title: article.title,
    summary: article.summary,
    content: article.content,
    tags: article.tags,
    imageUrl: article.cover?.url ?? home.seo.ogImage?.url ?? null,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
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
            href="/articles"
            className="inline-flex items-center gap-2 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            All articles
          </Link>
          <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-primary-strong uppercase">
            Article
          </p>
          <h1
            id="page-heading"
            className="mt-3 font-heading text-3xl/tight font-semibold tracking-tight text-balance text-foreground sm:text-5xl/tight"
          >
            {article.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {publishedLabel && (
              <time dateTime={article.publishedAt ?? undefined}>
                {publishedLabel}
              </time>
            )}
            {article.updatedAt && article.updatedAt !== article.publishedAt && (
              <span>Updated {formatIsoDayMonthYear(article.updatedAt)}</span>
            )}
            <span>{home.profile.name}</span>
          </div>
          {article.tags.length > 0 && (
            <ul
              aria-label="Tags"
              className="mt-4 flex flex-wrap items-center gap-2"
            >
              {article.tags.map((tag) => (
                <li key={tag}>
                  <Badge variant="secondary">{tag}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        {article.cover && (
          // eslint-disable-next-line @next/next/no-img-element -- dynamic R2 URLs; mirrors media-thumb convention
          <img
            src={article.cover.url}
            alt={article.cover.alt}
            loading="eager"
            decoding="async"
            width={article.cover.width ?? undefined}
            height={article.cover.height ?? undefined}
            className="mb-10 aspect-[16/9] w-full rounded-3xl object-cover ring-1 ring-foreground/10"
          />
        )}
        {article.summary && (
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            {article.summary}
          </p>
        )}
        <PlainText
          text={article.content}
          className="mt-6 space-y-5 text-[17px]"
        />

        {article.url && (
          <p className="mt-8">
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-primary-strong transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              Read the original publication
              <ArrowUpRightIcon className="size-4" aria-hidden="true" />
            </a>
          </p>
        )}

        <AuthorByline profile={home.profile} />
      </div>
    </article>
  )
}
