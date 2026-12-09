import Link from "next/link"
import { ArrowLeftIcon, type LucideIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { splitBioParagraphs } from "@/lib/public/view-model"

interface PublicPageHeaderProps {
  eyebrow: string
  title: string
  description: string
}

/** Shared hero band for standalone public collection pages. */
export function PublicPageHeader({
  eyebrow,
  title,
  description,
}: PublicPageHeaderProps) {
  return (
    <div className="relative overflow-hidden border-b border-foreground/5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -start-40 -top-1/4 size-[520px] rounded-full bg-primary/5 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-40 -bottom-1/3 size-[520px] rounded-full bg-primary/5 blur-3xl"
      />
      <div className="relative mx-auto w-full max-w-7xl px-4 pt-10 pb-10 sm:px-6 sm:pt-14 sm:pb-14 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          Back to home
        </Link>
        <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-primary-strong uppercase">
          {eyebrow}
        </p>
        <h1
          id="page-heading"
          className="mt-3 max-w-3xl font-heading text-4xl/tight font-semibold tracking-tight text-balance text-foreground sm:text-5xl/tight"
        >
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  )
}

interface EmptyCollectionStateProps {
  icon: LucideIcon
  title: string
  hint: string
}

/**
 * Honest empty state for collections with no published rows yet — never
 * fills the page with fabricated entries.
 */
export function EmptyCollectionState({
  icon: Icon,
  title,
  hint,
}: EmptyCollectionStateProps) {
  return (
    <div className="rounded-3xl bg-card p-10 text-center shadow-xs ring-1 ring-foreground/8 sm:p-14">
      <div
        aria-hidden="true"
        className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong"
      >
        <Icon className="size-6" />
      </div>
      <h2 className="mt-5 font-heading text-xl font-semibold text-foreground">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {hint}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="outline"
          render={<Link href="/#publications" />}
          nativeButton={false}
        >
          Browse publications
        </Button>
        <Button render={<Link href="/#contact" />} nativeButton={false}>
          Get in touch
        </Button>
      </div>
    </div>
  )
}

/** Plain-text long-form paragraphs (authored content; never raw HTML). */
export function PlainText({
  text,
  className = "space-y-5",
}: {
  text: string
  className?: string
}) {
  const paragraphs = splitBioParagraphs(text)
  if (paragraphs.length === 0) return null
  return (
    <div className={className}>
      {paragraphs.map((paragraph, index) => (
        <p
          key={index}
          className="leading-7 whitespace-pre-line text-foreground/90"
        >
          {paragraph}
        </p>
      ))}
    </div>
  )
}

/** "About the author" byline used at the foot of writing pages. */
export function AuthorByline({
  profile,
}: {
  profile: {
    monogram: string
    name: string
    role: string
    departmentShort: string
    institutionShort: string
  }
}) {
  return (
    <div className="mt-12 border-t border-foreground/10 pt-8">
      <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
        About the author
      </p>
      <div className="mt-3 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
        >
          {profile.monogram}
        </span>
        <div className="min-w-0">
          <Link
            href="/"
            className="rounded-sm font-heading text-base font-semibold text-foreground transition-colors outline-none hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring"
          >
            {profile.name}
          </Link>
          <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
            {profile.role} · {profile.departmentShort} ·{" "}
            {profile.institutionShort}
          </p>
        </div>
      </div>
    </div>
  )
}

/** Page-level content well under the header band. */
export function ListingContainer({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      {children}
    </div>
  )
}
