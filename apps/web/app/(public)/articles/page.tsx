import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRightIcon, ArrowUpRightIcon, NewspaperIcon } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"

import {
  EmptyCollectionState,
  ListingContainer,
  PublicPageHeader,
} from "@/components/public/listing"
import { getCachedPublicArticles, getPublicHome } from "@/lib/public/queries"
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
    title: "Articles",
    description: `Scholarly essays and technical articles by ${home.profile.name} on ${home.profile.tagline}.`,
    path: "/articles",
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: home.seo.ogImage,
  })
}

export default async function ArticlesPage() {
  const [home, articles] = await Promise.all([
    getPublicHome(),
    getCachedPublicArticles(),
  ])
  const listJsonLd =
    articles.length > 0
      ? buildItemListJsonLd({
          name: "Articles",
          siteUrl: home.seo.siteUrl,
          path: "/articles",
          items: articles.map((article) => ({
            name: article.title,
            path: `/articles/${article.slug}`,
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
        title="Articles"
        description={`In-depth scholarly essays and technical articles on ${home.profile.tagline}.`}
      />
      <ListingContainer>
        {articles.length === 0 ? (
          <EmptyCollectionState
            icon={NewspaperIcon}
            title="No articles published yet"
            hint="Essays appear here once published from the admin console. Published research output is also mirrored on the publications page and Google Scholar."
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {articles.map((article) => {
              const published = formatIsoMonthYear(article.publishedAt)
              return (
                <li key={article.id} className="flex">
                  <article className="flex h-full w-full flex-col overflow-hidden rounded-3xl bg-card shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-md">
                    {article.cover && (
                      // eslint-disable-next-line @next/next/no-img-element -- dynamic R2 URLs; mirrors media-thumb convention
                      <img
                        src={article.cover.url}
                        alt={article.cover.alt}
                        loading="lazy"
                        decoding="async"
                        width={article.cover.width ?? undefined}
                        height={article.cover.height ?? undefined}
                        className="h-44 w-full object-cover"
                      />
                    )}
                    <div className="flex grow flex-col gap-3 p-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {published && (
                          <time dateTime={article.publishedAt ?? undefined}>
                            {published}
                          </time>
                        )}
                        {article.tags.slice(0, 2).map((tag) => (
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
                          href={`/articles/${article.slug}`}
                          className="rounded-sm transition-colors outline-none hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {article.title}
                        </Link>
                      </h2>
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {article.summary}
                      </p>
                      <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                        <Link
                          href={`/articles/${article.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-primary-strong transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Read article
                          <ArrowRightIcon
                            className="size-4"
                            aria-hidden="true"
                          />
                        </Link>
                        {article.url && (
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Original source for ${article.title} (opens in a new tab)`}
                            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-foreground/10 text-muted-foreground transition-colors outline-none hover:border-primary/25 hover:bg-primary-soft hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <ArrowUpRightIcon
                              className="size-4"
                              aria-hidden="true"
                            />
                          </a>
                        )}
                      </div>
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
