"use client"

import Link from "next/link"
import { useEffect } from "react"
import { CloudSunIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

/**
 * Public segment error boundary. Static copy only — never touches the
 * database or the RSC payload, so it renders even when everything else is
 * broken. `reset()` re-renders the segment; the home link is the escape
 * hatch when the failure is data-dependent.
 */
export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[public-error]", error.digest ?? error.message)
  }, [error])

  return (
    <main
      id="main-content"
      className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
    >
      <div
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-3xl bg-primary-soft text-primary-strong"
      >
        <CloudSunIcon className="size-8" />
      </div>
      <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
        Something went wrong
      </p>
      <h1 className="mt-3 max-w-xl font-heading text-4xl/tight font-semibold tracking-tight text-balance text-foreground">
        This page hit an unexpected error.
      </h1>
      <p className="mt-4 max-w-md leading-relaxed text-pretty text-muted-foreground">
        The rest of the site is unaffected. Try again, or head back to the
        homepage.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button
          variant="outline"
          render={<Link href="/" />}
          nativeButton={false}
        >
          Back to home
        </Button>
      </div>
    </main>
  )
}
