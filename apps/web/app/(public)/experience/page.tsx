import type { Metadata } from "next"
import { BriefcaseBusinessIcon, CheckIcon, MapPinIcon } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"

import {
  EmptyCollectionState,
  ListingContainer,
  PlainText,
  PublicPageHeader,
} from "@/components/public/listing"
import { getCachedPublicExperiences, getPublicHome } from "@/lib/public/queries"
import { buildRouteMetadata } from "@/lib/public/seo"
import { formatExperienceRange } from "@/lib/public/view-model"

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const home = await getPublicHome()
  return buildRouteMetadata({
    title: "Experience",
    description: `Academic and industry experience of ${home.profile.name} — roles, institutions and contributions in computer science education and applied research.`,
    path: "/experience",
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: home.seo.ogImage,
  })
}

export default async function ExperiencePage() {
  const [home, experiences] = await Promise.all([
    getPublicHome(),
    getCachedPublicExperiences(),
  ])

  return (
    <section aria-labelledby="page-heading">
      <PublicPageHeader
        eyebrow="Career"
        title="Experience"
        description="Where I have taught, led and applied machine learning — in the classroom, the lab and curriculum development."
      />
      <ListingContainer>
        {experiences.length === 0 ? (
          <EmptyCollectionState
            icon={BriefcaseBusinessIcon}
            title="Experience timeline coming soon"
            hint="Confirmed roles will appear here once published from the admin console. In the meantime, the about section covers current responsibilities and the teaching page covers coursework."
          />
        ) : (
          <ol className="relative space-y-8 border-s border-foreground/10 ps-6 sm:ps-10">
            {experiences.map((entry) => (
              <li key={entry.id} className="relative">
                <div className="rounded-3xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-heading text-xl leading-snug font-semibold text-balance text-foreground">
                        {entry.role}
                      </h2>
                      <p className="mt-1 text-base font-medium text-muted-foreground">
                        {entry.organization}
                        {entry.department ? ` · ${entry.department}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.isCurrent && <Badge>Current</Badge>}
                      {entry.employmentType && (
                        <Badge variant="outline">{entry.employmentType}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground/80">
                      {formatExperienceRange(
                        entry.startDate,
                        entry.endDate,
                        entry.isCurrent
                      )}
                    </span>
                    {entry.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPinIcon className="size-4" aria-hidden="true" />
                        {entry.location}
                      </span>
                    )}
                  </div>
                  {entry.description && (
                    <PlainText
                      text={entry.description}
                      className="mt-4 space-y-4 leading-7 text-foreground/90"
                    />
                  )}
                  {entry.highlights.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {entry.highlights.map((highlight, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/90"
                        >
                          <CheckIcon
                            className="mt-0.5 size-4 shrink-0 text-primary-strong"
                            aria-hidden="true"
                          />
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </ListingContainer>
    </section>
  )
}
