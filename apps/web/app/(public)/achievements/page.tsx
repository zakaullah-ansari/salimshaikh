import type { Metadata } from "next"
import {
  ArrowUpRightIcon,
  AwardIcon,
  Building2Icon,
  CalendarDaysIcon,
} from "lucide-react"

import {
  EmptyCollectionState,
  ListingContainer,
  PlainText,
  PublicPageHeader,
} from "@/components/public/listing"
import {
  getCachedPublicAchievements,
  getPublicHome,
} from "@/lib/public/queries"
import { buildRouteMetadata } from "@/lib/public/seo"
import { formatIsoMonthYear } from "@/lib/public/view-model"

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const home = await getPublicHome()
  return buildRouteMetadata({
    title: "Achievements",
    description: `Selected awards, grants, talks and recognitions of ${home.profile.name} in computer science education and applied research.`,
    path: "/achievements",
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: home.seo.ogImage,
  })
}

export default async function AchievementsPage() {
  const [home, achievements] = await Promise.all([
    getPublicHome(),
    getCachedPublicAchievements(),
  ])

  return (
    <section aria-labelledby="page-heading">
      <PublicPageHeader
        eyebrow="Recognition"
        title="Achievements"
        description="Awards, grants, invited talks and other recognitions across teaching and research."
      />
      <ListingContainer>
        {achievements.length === 0 ? (
          <EmptyCollectionState
            icon={AwardIcon}
            title="No achievements published yet"
            hint="Verified recognitions will appear here once published from the admin console. Peer-reviewed output is listed under Publications."
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {achievements.map((achievement) => {
              const achieved = formatIsoMonthYear(achievement.achievedOn)
              return (
                <li key={achievement.id} className="flex">
                  <article className="flex h-full w-full flex-col gap-4 rounded-3xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-7">
                    <div
                      aria-hidden="true"
                      className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong"
                    >
                      <AwardIcon className="size-6" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-heading text-lg leading-snug font-semibold text-balance text-foreground">
                        {achievement.url ? (
                          <a
                            href={achievement.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-sm transition-colors outline-none hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {achievement.title}
                          </a>
                        ) : (
                          achievement.title
                        )}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                        {achievement.issuer && (
                          <span className="inline-flex items-center gap-1.5">
                            <Building2Icon
                              className="size-4"
                              aria-hidden="true"
                            />
                            {achievement.issuer}
                          </span>
                        )}
                        {achieved && (
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDaysIcon
                              className="size-4"
                              aria-hidden="true"
                            />
                            <time
                              dateTime={achievement.achievedOn ?? undefined}
                            >
                              {achieved}
                            </time>
                          </span>
                        )}
                      </div>
                    </div>
                    {achievement.description && (
                      <PlainText
                        text={achievement.description}
                        className="space-y-3 text-sm leading-relaxed text-foreground/90"
                      />
                    )}
                    {achievement.url && (
                      <a
                        href={achievement.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-full pt-2 text-sm font-medium text-primary-strong transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Learn more
                        <ArrowUpRightIcon
                          className="size-4"
                          aria-hidden="true"
                        />
                      </a>
                    )}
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
