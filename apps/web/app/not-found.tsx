import Link from "next/link"
import { CompassIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { profile } from "@/data/profile"
import { deriveMonogram } from "@/lib/public/view-model"

/**
 * App-wide 404. Rendered for unmatched routes and for `notFound()` calls in
 * public detail pages. Static baseline only — never touches the database.
 */
export default function NotFound() {
  const monogram = deriveMonogram(profile.name)

  return (
    <main
      id="main-content"
      className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
    >
      <div
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-3xl bg-primary-soft text-primary-strong"
      >
        <CompassIcon className="size-8" />
      </div>
      <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
        404 · {monogram || "Not found"}
      </p>
      <h1 className="mt-3 max-w-xl font-heading text-4xl/tight font-semibold tracking-tight text-balance text-foreground">
        This page took a wrong turn.
      </h1>
      <p className="mt-4 max-w-md leading-relaxed text-pretty text-muted-foreground">
        The link may be outdated, or the page was moved while the site is
        reorganised around the public portfolio.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button render={<Link href="/" />} nativeButton={false}>
          Back to home
        </Button>
        <Button
          variant="outline"
          render={<Link href="/#contact" />}
          nativeButton={false}
        >
          Get in touch
        </Button>
      </div>
    </main>
  )
}
