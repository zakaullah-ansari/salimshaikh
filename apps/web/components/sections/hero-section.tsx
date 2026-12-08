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
  type LucideIcon,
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
      {/* Maia depth: one soft blurred halo per side, kept behind all content */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -start-32 -top-32 -z-10 size-[28rem] rounded-full bg-primary/10 blur-3xl dark:bg-primary/[0.07]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-24 top-16 -z-10 size-[24rem] rounded-full bg-chart-1/15 blur-3xl dark:bg-chart-2/[0.07]"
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

          {/* Right: identity stage + non-overlapping credential highlights */}
          <div className="mx-auto flex w-full max-w-md flex-col gap-4 lg:col-span-5 lg:max-w-none">
            <div className="relative overflow-hidden rounded-3xl border border-foreground/8 bg-linear-to-b from-primary-soft/70 via-card to-card p-5 shadow-xs sm:p-7 dark:from-primary-soft/35">
              <div className="flex w-full items-center justify-start">
                <Badge
                  variant="outline"
                  className="h-auto max-w-full gap-1.5 rounded-full border-foreground/10 bg-card px-3 py-1 text-xs shadow-xs"
                >
                  <MapPinIcon
                    aria-hidden="true"
                    className="size-3 shrink-0 text-primary-strong"
                  />
                  <span className="truncate">{profile.locality}</span>
                </Badge>
              </div>

              <div className="mt-6 flex flex-col items-center gap-5 text-center">
                {/*
                 * Orbit tracks live ONLY inside this fixed square, concentric
                 * with the medallion — they can never drift behind name/role
                 * text or collide with the thesis capsule when copy wraps.
                 */}
                <div className="relative flex size-44 shrink-0 items-center justify-center sm:size-48">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border border-dashed border-primary/25 dark:border-primary-strong/25"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3.5 rounded-full border border-primary/12 bg-primary-soft/45 dark:border-primary-strong/15 dark:bg-primary-soft/25"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-start justify-center"
                  >
                    <span className="size-2.5 -translate-y-1/2 rounded-full bg-primary ring-4 ring-card" />
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-end justify-center"
                  >
                    <span className="size-1.5 translate-y-1/2 rounded-full bg-primary/45 ring-2 ring-card" />
                  </div>

                  {profile.avatar ? (
                    <div className="relative size-24 overflow-hidden rounded-full border border-primary/15 bg-card shadow-md ring-4 ring-card sm:size-28">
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
                      className="relative flex size-24 items-center justify-center rounded-full border border-primary/15 bg-card font-heading text-3xl font-semibold tracking-tight text-primary-strong shadow-md ring-4 ring-card sm:size-28 sm:text-4xl"
                    >
                      {profile.monogram}
                    </div>
                  )}
                </div>

                <div className="w-full max-w-xs space-y-1.5">
                  <p className="font-heading text-xl font-semibold tracking-tight text-balance break-words text-foreground sm:text-2xl">
                    {profile.name}
                  </p>
                  <p className="text-sm leading-snug font-medium text-balance text-primary-strong">
                    {profile.role}
                  </p>
                  <p className="mx-auto max-w-[18rem] text-xs leading-relaxed text-pretty break-words text-muted-foreground">
                    {profile.departmentShort} &middot; {profile.institution}
                  </p>
                </div>
              </div>

              {phd?.thesis && (
                <div className="mt-6 w-full rounded-2xl border border-foreground/8 bg-card p-4 text-start shadow-xs dark:bg-muted/25">
                  <p className="mb-1 text-[11px] font-semibold tracking-wider text-primary-strong uppercase">
                    {phd.isDoctorate ? "Doctoral Thesis" : "Thesis"}
                    {phd.awardedOn ? <> &middot; {phd.awardedOn}</> : null}
                  </p>
                  <p className="line-clamp-3 text-xs leading-relaxed text-foreground/90 italic">
                    &ldquo;{phd.thesis}&rdquo;
                  </p>
                </div>
              )}
            </div>

            {(doctorateBadge || publicationBadge) && (
              <ul
                aria-label="Academic highlights"
                className="grid grid-cols-1 items-stretch gap-3 min-[420px]:grid-cols-2"
              >
                {doctorateBadge && (
                  <HeroHighlightCard
                    icon={AwardIcon}
                    title={doctorateBadge.title}
                    subtitle={doctorateBadge.subtitle}
                  />
                )}
                {publicationBadge && (
                  <HeroHighlightCard
                    icon={HeartPulseIcon}
                    title={publicationBadge.title}
                    subtitle={publicationBadge.subtitle}
                  />
                )}
              </ul>
            )}
          </div>
        </div>

        {/* UIAble affiliation / venue strip */}
        {affiliationStrip.length > 0 && (
          <div className="mt-12 rounded-3xl border border-foreground/8 bg-card px-6 py-6 shadow-xs sm:px-8 lg:mt-14">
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
              <ul className="flex flex-wrap items-center gap-2 lg:flex-1">
                {affiliationStrip.map((mark) => (
                  <li
                    key={`${mark.kind}:${mark.name}`}
                    className="flex items-center"
                  >
                    <span
                      title={mark.kind}
                      className="inline-flex items-center rounded-full bg-muted/60 px-3 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-foreground/5"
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

function HeroHighlightCard({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon
  title: string
  subtitle: string
}) {
  return (
    <li className="flex h-full items-center gap-3 rounded-2xl border border-foreground/8 bg-card p-3.5 shadow-xs">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
      >
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block text-xs leading-snug font-semibold break-words text-foreground">
          {title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-snug break-words text-muted-foreground">
          {subtitle}
        </span>
      </span>
    </li>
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
