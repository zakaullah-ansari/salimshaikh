import Link from "next/link"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AwardIcon,
  BookOpenIcon,
  Building2Icon,
  CheckCircle2Icon,
  FileTextIcon,
  HeartPulseIcon,
  MapPinIcon,
  SparklesIcon,
} from "lucide-react"

import {
  academicStats as defaultStats,
  affiliationStrip as defaultAffiliationStrip,
  almaMaters as defaultAlmaMaters,
  education as defaultEducation,
  publications as defaultPublications,
  type AffiliationMark,
  type AlmaMaterBadge,
  type Education,
  type Publication,
} from "@/data/profile"
import {
  BASELINE_PROFILE_VIEW,
  formatDegreeTrail,
  formatDoctorateBadge,
  formatPublicationBadge,
  type AcademicStat,
  type PublicProfileView,
} from "@/lib/public/view-model"

interface HeroSectionProps {
  profile?: PublicProfileView
  almaMaters?: readonly AlmaMaterBadge[]
  affiliationStrip?: readonly AffiliationMark[]
  education?: readonly Education[]
  publications?: readonly Publication[]
  stats?: readonly AcademicStat[]
}

export function HeroSection({
  profile = BASELINE_PROFILE_VIEW,
  almaMaters = defaultAlmaMaters,
  affiliationStrip = defaultAffiliationStrip,
  education = defaultEducation,
  publications = defaultPublications,
  stats = defaultStats,
}: HeroSectionProps) {
  const phd =
    education.find((item) => item.isDoctorate) ??
    [...education].sort((a, b) => b.year.localeCompare(a.year))[0]
  const degreeStat =
    stats.find((stat) => /degrees/i.test(stat.label)) ??
    deriveInlineDegreeStat(education)
  const degreeTrail = formatDegreeTrail(education)
  const doctorateBadge = formatDoctorateBadge(education)
  const publicationBadge = formatPublicationBadge(publications)

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden px-4 pt-8 pb-16 sm:px-6 sm:pt-12 sm:pb-20 lg:px-8 lg:pt-14"
    >
      {/* Maia depth: oversized soft blurred gradient halos behind the hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -start-32 -top-32 -z-10 size-[30rem] rounded-full bg-primary/12 blur-3xl dark:bg-primary/8"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-24 top-16 -z-10 size-[26rem] rounded-full bg-chart-1/25 blur-3xl dark:bg-chart-2/10"
      />

      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left: personal greeting, two-tone editorial H1, CTAs, alma-mater trust stack */}
          <div className="flex animate-fade-up flex-col items-start gap-6 lg:col-span-7">
            <Badge
              variant="secondary"
              className="h-auto gap-2 rounded-full border border-primary/15 bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-xs"
            >
              <span className="relative flex size-2" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-primary" />
              </span>
              {profile.statusLabel}
            </Badge>

            <div className="space-y-4">
              <p className="inline-flex items-center gap-2 font-heading text-base font-medium text-foreground/80 sm:text-lg dark:text-muted-foreground">
                <SparklesIcon
                  aria-hidden="true"
                  className="size-4 text-primary-strong"
                />
                Hi, I&rsquo;m {profile.name}
              </p>
              <h1
                id="hero-heading"
                className="font-heading text-4xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl sm:leading-[1.1] lg:text-[3rem] xl:text-[3.25rem]"
              >
                <span className="block">{profile.heroHeadlineLine1}</span>
                <span className="block text-primary-strong">
                  {profile.heroHeadlineLine2}
                </span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
                {profile.heroSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                size="lg"
                render={<Link href="#publications" />}
                className="h-12 rounded-full px-6 shadow-sm"
                nativeButton={false}
              >
                <BookOpenIcon data-icon="inline-start" />
                Explore Publications
                <ArrowRightIcon
                  data-icon="inline-end"
                  className="rtl:rotate-180"
                />
              </Button>
              <Button
                variant="outline"
                size="lg"
                render={<Link href="#contact" />}
                className="h-12 rounded-full bg-card px-6"
                nativeButton={false}
              >
                Let&rsquo;s Connect
                <ArrowUpRightIcon data-icon="inline-end" />
              </Button>
              {profile.resumeUrl && (
                <Button
                  variant="outline"
                  size="lg"
                  render={
                    <a
                      href={profile.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  className="h-12 rounded-full bg-card px-6"
                  nativeButton={false}
                >
                  <FileTextIcon data-icon="inline-start" />
                  Download CV
                </Button>
              )}
            </div>

            {/* UIAble trust strip — overlapping alma-mater seals + verified degrees */}
            {(almaMaters.length > 0 || degreeStat) && (
              <div className="flex flex-wrap items-center gap-4 pt-2">
                {almaMaters.length > 0 && (
                  <ul
                    className="flex -space-x-2.5 rtl:space-x-reverse"
                    aria-label="Alma maters"
                  >
                    {almaMaters.map((item) => (
                      <li
                        key={`${item.initials}:${item.institution}`}
                        title={`${item.institution} — ${item.credential}`}
                        className="flex size-10 items-center justify-center rounded-full bg-card text-[11px] font-semibold text-primary-strong shadow-xs ring-2 ring-background first:bg-primary-soft"
                      >
                        <span aria-hidden="true">{item.initials}</span>
                        <span className="sr-only">
                          {item.institution}: {item.credential}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {degreeStat && (
                  <div className="min-w-0 space-y-0.5 text-start">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      {degreeStat.value} {degreeStat.label}
                      <CheckCircle2Icon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary-strong"
                      />
                    </p>
                    <p className="max-w-md text-xs text-muted-foreground">
                      {degreeTrail || degreeStat.detail}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: UIAble portrait/identity stage with floating glass credential badges */}
          <div className="relative mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
            {/* rounded-3xl gradient blur halo */}
            <div
              aria-hidden="true"
              className="absolute -inset-3 rounded-3xl bg-linear-to-br from-primary/25 via-primary-soft to-chart-1/25 opacity-80 blur-2xl"
            />

            <div className="relative overflow-hidden rounded-3xl bg-linear-to-b from-primary-soft via-card to-card p-6 shadow-sm ring-1 ring-foreground/10 sm:p-8">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-64 bg-dotted-grid [mask-image:linear-gradient(to_bottom,black,transparent)] opacity-60"
              />
              {/* Concentric academic seal rings */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute start-1/2 top-44 size-64 -translate-x-1/2 rounded-full border border-primary/15 rtl:translate-x-1/2"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute start-1/2 top-56 size-40 -translate-x-1/2 rounded-full border border-primary/20 bg-primary/5 rtl:translate-x-1/2"
              />

              <div className="relative flex min-h-[24rem] flex-col items-center justify-between gap-8">
                <div className="flex w-full items-center justify-start gap-2">
                  <Badge
                    variant="outline"
                    className="h-auto gap-1.5 rounded-full bg-card/90 px-3 py-1 backdrop-blur"
                  >
                    <MapPinIcon aria-hidden="true" className="size-3" />
                    {profile.locality}
                  </Badge>
                </div>

                {/* Central portrait medallion (uploaded avatar) or monogram fallback */}
                <div className="relative flex flex-col items-center gap-4 py-6 text-center">
                  {profile.avatar ? (
                    <div className="relative size-28 overflow-hidden rounded-full bg-card shadow-md ring-8 ring-card/60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={profile.avatar.url}
                        alt={profile.avatar.alt}
                        width={profile.avatar.width ?? 112}
                        height={profile.avatar.height ?? 112}
                        className="size-full object-cover"
                        fetchPriority="high"
                        decoding="async"
                      />
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex size-28 items-center justify-center rounded-full bg-card font-heading text-4xl font-semibold tracking-tight text-primary-strong shadow-md ring-8 ring-card/60"
                    >
                      {profile.monogram}
                    </div>
                  )}
                  <div className="space-y-1">
                    <p className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                      {profile.name}
                    </p>
                    <p className="text-sm font-medium text-primary-strong">
                      {profile.role}
                    </p>
                    <p className="mx-auto max-w-[16rem] text-xs leading-relaxed text-muted-foreground">
                      {profile.departmentShort} &middot; {profile.institution}
                    </p>
                  </div>
                </div>

                {/* Bottom glass nameplate / thesis capsule */}
                {phd?.thesis && (
                  <div className="w-full rounded-2xl border border-foreground/8 bg-card/85 p-4 text-start backdrop-blur-sm">
                    <p className="mb-1 text-[11px] font-semibold tracking-wider text-primary-strong uppercase">
                      {phd.isDoctorate ? "Doctoral Thesis" : "Thesis"}
                      {phd.awardedOn ? <> &middot; {phd.awardedOn}</> : null}
                    </p>
                    <p className="line-clamp-2 text-xs leading-relaxed text-foreground/90 italic">
                      &ldquo;{phd.thesis}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Floating glass badge 1 — top end: highest / doctoral credential */}
            {doctorateBadge && (
              <div className="absolute -end-2 -top-5 z-10 hidden max-w-[15rem] animate-float-slow items-center gap-2.5 rounded-2xl border border-foreground/8 bg-card/95 px-3.5 py-2.5 shadow-md backdrop-blur-md sm:flex lg:-end-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                  <AwardIcon aria-hidden="true" className="size-4.5" />
                </span>
                <span className="min-w-0 text-start leading-tight">
                  <span className="block text-xs font-semibold text-foreground">
                    {doctorateBadge.title}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {doctorateBadge.subtitle}
                  </span>
                </span>
              </div>
            )}

            {/* Floating glass badge 2 — bottom start: latest selected publication */}
            {publicationBadge && (
              <div className="absolute -start-2 -bottom-6 z-10 hidden max-w-[16rem] animate-float-delayed items-center gap-2.5 rounded-2xl border border-foreground/8 bg-card/95 px-3.5 py-2.5 shadow-md backdrop-blur-md sm:flex lg:-start-5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                  <HeartPulseIcon aria-hidden="true" className="size-4.5" />
                </span>
                <span className="min-w-0 text-start leading-tight">
                  <span className="block text-xs font-semibold text-foreground">
                    {publicationBadge.title}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {publicationBadge.subtitle}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* UIAble affiliation / venue strip */}
        {affiliationStrip.length > 0 && (
          <div className="mt-16 rounded-3xl border border-foreground/8 bg-card px-6 py-6 shadow-xs sm:px-8 lg:mt-20">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8">
              <div className="shrink-0 space-y-1 lg:w-48">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-foreground uppercase">
                  <Building2Icon
                    aria-hidden="true"
                    className="size-3.5 text-primary-strong"
                  />
                  Affiliations &amp; Venues
                </p>
                <p className="text-xs text-muted-foreground">
                  Institutions &amp; peer-reviewed publishers
                </p>
              </div>
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:flex-1 lg:justify-between lg:gap-2">
                {affiliationStrip.map((mark) => (
                  <li
                    key={`${mark.kind}:${mark.name}`}
                    className="flex items-center"
                  >
                    <span
                      title={mark.kind}
                      className="inline-flex items-center rounded-full bg-muted/70 px-3 py-1.5 text-xs font-medium text-foreground/80 lg:bg-transparent lg:px-1.5 lg:font-semibold"
                    >
                      {mark.name}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function deriveInlineDegreeStat(
  education: readonly Education[]
): AcademicStat | null {
  if (education.length === 0) return null
  const allComputing = education.every((item) =>
    /computer|computing|information|software|engineering/i.test(item.field)
  )
  return {
    value: String(education.length).padStart(2, "0"),
    label: allComputing ? "Computing Degrees" : "Academic Degrees",
    detail: formatDegreeTrail(education),
  }
}
