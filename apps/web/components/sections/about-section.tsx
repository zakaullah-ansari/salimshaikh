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
  AwardIcon,
  BookOpenIcon,
  Building2Icon,
  CheckCircle2Icon,
  GraduationCapIcon,
  MapPinIcon,
} from "lucide-react"

import { SectionHeading } from "@/components/section-heading"
import {
  academicStats as defaultStats,
  education as defaultEducation,
  profile as staticProfile,
  type Education,
} from "@/data/profile"
import {
  BASELINE_PROFILE_VIEW,
  formatEducationYearRange,
  type AcademicStat,
  type PublicProfileView,
} from "@/lib/public/view-model"

interface AboutSectionProps {
  profile?: PublicProfileView
  education?: readonly Education[]
  stats?: readonly AcademicStat[]
}

export function AboutSection({
  profile = BASELINE_PROFILE_VIEW,
  education = defaultEducation,
  stats = defaultStats,
}: AboutSectionProps) {
  const yearRange = formatEducationYearRange(education)
  const locality = profile.locality.split(",")[0]?.trim() || profile.locality
  const aboutDescription =
    profile.role === staticProfile.role
      ? `Associate Professor and Head of ${profile.departmentShort} at ${profile.institutionShort}, ${locality} — bridging foundational computer science education with ML research for healthcare.`
      : `${profile.role} · ${profile.departmentShort} at ${profile.institutionShort}, ${locality} — bridging foundational computer science education with applied machine learning research.`

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-14">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: editorial bio + checkmark credential summary */}
          <div className="flex flex-col gap-8 lg:col-span-7">
            <SectionHeading
              id="about-heading"
              eyebrow="About Me"
              title="Academic leadership grounded"
              mutedTitle="in applied machine learning."
              description={aboutDescription}
            />

            <div className="space-y-5 text-base leading-relaxed text-muted-foreground">
              {profile.bio.map((paragraph, index) => (
                <p
                  key={index}
                  className={cn(
                    index === 0 && "text-lg font-medium text-foreground/90"
                  )}
                >
                  {paragraph}
                </p>
              ))}
            </div>

            {/* UIAble credential checkmarks (derived from verified education records) */}
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-1">
              {education.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 text-sm leading-relaxed text-foreground"
                >
                  <CheckCircle2Icon
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-primary-strong"
                  />
                  <span>
                    <span className="font-semibold">
                      {item.degree} in {item.field}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      — {item.institution} ({item.awardedOn ?? item.year})
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <div>
              <Button
                variant="outline"
                render={<Link href="#methodology" />}
                className="rounded-full bg-card px-5"
                nativeButton={false}
              >
                Explore Research Methodology
                <ArrowRightIcon
                  data-icon="inline-end"
                  className="rtl:rotate-180"
                />
              </Button>
            </div>
          </div>

          {/* Right: Maia education timeline card */}
          <Card className="rounded-3xl shadow-sm [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)] lg:col-span-5">
            <CardHeader className="gap-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="font-heading text-xl font-semibold">
                  Education Journey
                </CardTitle>
                {yearRange && (
                  <Badge
                    variant="secondary"
                    className="h-auto rounded-full bg-primary-soft px-3 py-1 font-semibold text-primary-strong"
                  >
                    {yearRange}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Progressive specialization from IT to ML-driven healthcare.
              </p>
            </CardHeader>

            <CardContent>
              {education.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Verified degree records will appear here once published.
                </p>
              ) : (
                <ol className="space-y-8">
                  {education.map((item, index) => {
                    const isLast = index === education.length - 1
                    const Icon = item.isDoctorate
                      ? GraduationCapIcon
                      : BookOpenIcon

                    return (
                      <li key={item.id} className="relative ps-11">
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="absolute start-4 top-9 bottom-[-2rem] w-px bg-border"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute start-0 top-0.5 flex size-8 items-center justify-center rounded-full ring-4 ring-card",
                            item.isDoctorate
                              ? "bg-primary text-primary-foreground"
                              : "bg-primary-soft text-primary-strong"
                          )}
                        >
                          <Icon className="size-4" />
                        </span>

                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant={
                                item.isDoctorate ? "default" : "secondary"
                              }
                              className="h-auto rounded-full px-2.5 py-0.5 font-semibold"
                            >
                              {item.degree}
                            </Badge>
                            <span className="text-sm font-medium text-muted-foreground">
                              {item.awardedOn
                                ? `Awarded ${item.awardedOn}`
                                : item.year}
                            </span>
                          </div>
                          <h3 className="font-heading text-base font-semibold text-foreground">
                            {item.field}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {item.institution}
                          </p>

                          {item.thesis && (
                            <div className="mt-3 rounded-2xl bg-muted/80 p-4">
                              <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-strong">
                                <AwardIcon
                                  aria-hidden="true"
                                  className="size-3.5"
                                />
                                {item.isDoctorate
                                  ? "Doctoral Thesis"
                                  : "Thesis"}
                              </p>
                              <p className="text-sm leading-relaxed text-foreground/85 italic">
                                &ldquo;{item.thesis}&rdquo;
                              </p>
                            </div>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}

              <div className="mt-8 flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary-soft/60 p-4">
                <Building2Icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-primary-strong"
                />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-foreground">
                    {profile.role} &middot; {profile.departmentShort}
                  </p>
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPinIcon aria-hidden="true" className="size-3" />
                    {profile.location}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* UIAble stat band — strictly derived facts on deep emerald */}
        {stats.length > 0 && (
          <div className="relative isolate overflow-hidden rounded-3xl bg-primary-deep px-6 py-8 text-primary-foreground shadow-sm sm:px-10 sm:py-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -end-20 -top-24 size-72 rounded-full border-[32px] border-white/6"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -start-16 -bottom-24 size-56 rounded-full bg-white/5 blur-2xl"
            />
            <dl
              className={cn(
                "relative grid grid-cols-1 gap-x-6 gap-y-8 min-[420px]:grid-cols-2",
                stats.length === 4
                  ? "lg:grid-cols-4"
                  : stats.length === 3
                    ? "lg:grid-cols-3"
                    : "lg:grid-cols-2"
              )}
            >
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="flex min-w-0 flex-col gap-1.5 text-center sm:text-start lg:border-s lg:border-white/15 lg:ps-8 lg:first:border-s-0 lg:first:ps-0"
                >
                  <dt className="order-2 text-sm font-semibold text-white">
                    {stat.label}
                  </dt>
                  <dd className="contents">
                    <span className="order-1 font-heading text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                      {stat.value}
                    </span>
                    <span className="order-3 text-xs leading-relaxed break-words text-white/85">
                      {stat.detail}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </section>
  )
}
