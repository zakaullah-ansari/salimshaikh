import { Button } from "@workspace/ui/components/button"
import { GraduationCapIcon } from "lucide-react"

import { PublicationExplorer } from "@/components/publication-explorer"
import { SectionHeading } from "@/components/section-heading"
import { publications, scholarLink } from "@/data/profile"

export function PublicationsSection() {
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
          </Button>
        </div>

        <PublicationExplorer publications={publications} />

        <p className="text-sm leading-relaxed text-muted-foreground">
          Co-author lists, DOIs, and citation metrics are maintained on each
          publication&apos;s Google Scholar record.
        </p>
      </div>
    </section>
  )
}
