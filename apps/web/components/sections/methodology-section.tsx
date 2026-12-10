import { Badge } from "@workspace/ui/components/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { CheckCircle2Icon, CompassIcon, ShieldCheckIcon } from "lucide-react"

import { SectionHeading } from "@/components/section-heading"
import {
  processStandards as defaultProcessStandards,
  profile as staticProfile,
  researchWorkflow as defaultResearchWorkflow,
  type ProcessStandardBlock,
  type WorkflowStep,
} from "@/data/profile"

interface MethodologySectionProps {
  workflow?: readonly WorkflowStep[]
  standards?: readonly ProcessStandardBlock[]
  institutionShort?: string
}

/**
 * UIAble "Disciplined Process" split: numbered 4-step research workflow on the
 * left paired with an academic standards checklist card on the right.
 */
export function MethodologySection({
  workflow = defaultResearchWorkflow,
  standards = defaultProcessStandards,
  institutionShort = staticProfile.institutionShort,
}: MethodologySectionProps) {
  return (
    <section
      id="methodology"
      aria-labelledby="methodology-heading"
      className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-12">
        <SectionHeading
          id="methodology-heading"
          eyebrow="Research Methodology"
          title="From systematic review"
          mutedTitle="to peer-reviewed ML systems."
          description="A research progression grounded in Dr. Shaikh's doctoral thesis and peer-reviewed publications on dengue prediction and healthcare recommender systems."
          align="center"
        />

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left: numbered 01–04 roadmap */}
          <ol className="space-y-0 lg:col-span-7">
            {workflow.map((item, index) => {
              const isLast = index === workflow.length - 1
              return (
                <li
                  key={`${item.step}:${item.title}`}
                  className="relative flex gap-5 pb-8 last:pb-0"
                >
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute start-6 top-13 bottom-0 w-px bg-border"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card font-heading text-sm font-semibold text-primary-strong shadow-xs ring-1 ring-foreground/10"
                  >
                    {item.step}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2.5 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-sm sm:p-6">
                    <h3 className="font-heading text-lg font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                    <Badge
                      variant="secondary"
                      className="h-auto max-w-full rounded-2xl bg-primary-soft px-3 py-1 text-start text-xs leading-relaxed font-medium whitespace-normal text-primary-strong"
                    >
                      {item.evidence}
                    </Badge>
                  </div>
                </li>
              )
            })}
          </ol>

          {/* Right: standards & credentials checklist panel */}
          <div className="lg:col-span-5">
            <Card className="rounded-3xl shadow-sm [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)] lg:sticky lg:top-28">
              <CardHeader className="gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong"
                >
                  <ShieldCheckIcon className="size-6" />
                </span>
                <div className="space-y-2">
                  <CardTitle className="font-heading text-xl font-semibold">
                    Academic Standards
                  </CardTitle>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Principles reflected across research, peer review, and
                    departmental teaching at {institutionShort}.
                  </p>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-5">
                  {standards.map((standard) => (
                    <li key={standard.title} className="flex items-start gap-3">
                      <CheckCircle2Icon
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-primary-strong"
                      />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {standard.title}
                        </p>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {standard.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-7 flex items-center gap-3 rounded-2xl bg-muted/80 p-4 text-sm">
                  <CompassIcon
                    aria-hidden="true"
                    className="size-5 shrink-0 text-primary-strong"
                  />
                  <span className="leading-relaxed text-foreground/90">
                    Focused on applied ML that connects rigorous modeling with
                    real-world healthcare challenges.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  )
}
