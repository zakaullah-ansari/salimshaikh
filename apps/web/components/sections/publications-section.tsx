import { Button } from "@workspace/ui/components/button"
import { GraduationCapIcon } from "lucide-react"

import { PublicationExplorer } from "@/components/publication-explorer"
import { SectionHeading } from "@/components/section-heading"
import {
  publicationFilters as defaultPublicationFilters,
  publications as defaultPublications,
  scholarLink as defaultScholarLink,
  type Publication,
  type PublicationFilter,
  type SocialLink,
} from "@/data/profile"

interface PublicationsSectionProps {
  publications?: readonly Publication[]
  filters?: readonly PublicationFilter[]
  scholarLink?: SocialLink
}

export function PublicationsSection({
  publications = defaultPublications,
  filters = defaultPublicationFilters,
  scholarLink = defaultScholarLink,
}: PublicationsSectionProps) {
  return (
    <section
      id="publications"
      aria-labelledby="publications-heading"
      className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="publications-heading"
            eyebrow="Selected Publications"
            title="Peer-reviewed research in"
            mutedTitle="healthcare ML & recommenders."
            description="Highlighted journal articles and reviews on dengue fever prediction, healthcare recommendation models, and wearable health monitoring."
          />
          <Button
            variant="outline"
            size="lg"
            render={
              <a
                href={scholarLink.href}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            className="h-11 w-fit shrink-0 rounded-full bg-card px-5"
            nativeButton={false}
          >
            <GraduationCapIcon data-icon="inline-start" />
            Full Scholar Record
            <span className="sr-only"> ({scholarLink.label})</span>
          </Button>
        </div>

        <PublicationExplorer publications={publications} filters={filters} />

        <p className="text-sm leading-relaxed text-muted-foreground">
          Co-author lists, DOIs, and citation metrics are maintained on each
          publication&apos;s Google Scholar record.
        </p>
      </div>
    </section>
  )
}
