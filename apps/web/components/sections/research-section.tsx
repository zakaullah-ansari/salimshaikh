import Link from "next/link"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BrainIcon,
  CloudRainIcon,
  HeartPulseIcon,
  MessagesSquareIcon,
  RadioIcon,
  ShieldCheckIcon,
  WatchIcon,
  type LucideIcon,
} from "lucide-react"

import { ResearchVisualDiagram } from "@/components/research-visuals"
import { SectionHeading } from "@/components/section-heading"
import {
  profile as defaultProfile,
  publications as defaultPublications,
  researchAreas as defaultResearchAreas,
  type Publication,
  type ResearchArea,
  type ResearchIcon,
} from "@/data/profile"

const researchIcons: Record<ResearchIcon, LucideIcon> = {
  brain: BrainIcon,
  "heart-pulse": HeartPulseIcon,
  "shield-check": ShieldCheckIcon,
  radio: RadioIcon,
  "cloud-rain": CloudRainIcon,
  watch: WatchIcon,
}

const relatedTopics: Record<string, string[]> = {
  "dengue-prediction": ["Dengue Prediction"],
  "healthcare-recommender": ["Recommender Systems"],
  "wearable-monitoring": ["IoT & Wearables"],
}

interface ResearchSectionProps {
  areas?: readonly ResearchArea[]
  publications?: readonly Publication[]
  collaborationNote?: string
}

/**
 * UIAble "Core Specialization" asymmetric bento grid adapted to Maia tokens.
 * Layout balances to full rows at 1-col (mobile), 2-col (md) and 3-col (lg).
 */
export function ResearchSection({
  areas = defaultResearchAreas,
  publications = defaultPublications,
  collaborationNote = defaultProfile.collaborationNote,
}: ResearchSectionProps) {
  return (
    <section
      id="research"
      aria-labelledby="research-heading"
      className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-12">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading
            id="research-heading"
            eyebrow="Research Specialization"
            title="Machine learning for health,"
            mutedTitle="prediction & intelligent sensing."
            description="From optimized ensemble classifiers for dengue fever to healthcare recommender systems, environmental forecasting, and wearable monitoring."
          />
          <Button
            variant="outline"
            render={<Link href="#publications" />}
            className="shrink-0 rounded-full bg-card px-5"
            nativeButton={false}
          >
            View Selected Publications
            <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {areas.map((area) => {
            const Icon: LucideIcon =
              researchIcons[area.icon as ResearchIcon] ?? BrainIcon
            const topics = relatedTopics[area.id] ?? area.tags
            const relatedPubs = publications.filter((pub) =>
              pub.topics.some((topic) => topics.includes(topic))
            )

            return (
              <Card
                key={area.id}
                className={cn(
                  "group overflow-hidden rounded-2xl shadow-sm transition-shadow duration-200 [--card-spacing:--spacing(6)] hover:shadow-md",
                  area.wide && "md:col-span-2",
                  area.flagship &&
                    "bg-linear-to-br from-primary-soft via-card to-card"
                )}
              >
                <CardHeader className="gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-strong shadow-xs ring-1 ring-primary/10"
                    >
                      <Icon className="size-5" />
                    </span>
                    <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {area.eyebrow}
                    </span>
                  </div>
                  <CardTitle className="font-heading text-xl font-semibold text-balance">
                    {area.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between gap-6">
                  <div className="space-y-5">
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {area.description}
                    </p>
                    <ResearchVisualDiagram visual={area.visual} />
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {area.tags.map((tag) => (
                        <Badge
                          key={tag}
                          variant="secondary"
                          className="h-auto rounded-full px-2.5 py-1 text-xs font-medium"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>

                    {relatedPubs.length > 0 && (
                      <div className="flex flex-wrap gap-2 border-t border-foreground/8 pt-4">
                        {relatedPubs.map((pub) => (
                          <a
                            key={pub.id}
                            href={pub.scholarUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-medium text-foreground ring-1 ring-foreground/10 transition-colors outline-none hover:text-primary-strong hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className="truncate">
                              {pub.publisher ?? pub.venue} &middot; {pub.year}
                            </span>
                            <ArrowUpRightIcon
                              aria-hidden="true"
                              className="size-3.5 shrink-0"
                            />
                            <span className="sr-only">: {pub.title}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}

          {/* 7th tile: collaboration card completes 2-col & 3-col rows */}
          <Card className="flex flex-col rounded-2xl border-primary/15 bg-primary-deep text-primary-foreground shadow-sm [--card-spacing:--spacing(6)] md:col-span-2 lg:col-span-1">
            <CardHeader className="gap-4">
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-xl bg-white/12 text-white"
              >
                <MessagesSquareIcon className="size-5" />
              </span>
              <CardTitle className="font-heading text-xl font-semibold text-white">
                Research Collaboration
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-6">
              <p className="text-sm leading-relaxed text-white/90">
                {collaborationNote}
              </p>
              <Button
                variant="secondary"
                render={<Link href="#contact" />}
                className="w-fit rounded-full bg-white px-5 text-primary-deep hover:bg-white/90"
                nativeButton={false}
              >
                Start a Conversation
                <ArrowRightIcon
                  data-icon="inline-end"
                  className="rtl:rotate-180"
                />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}
