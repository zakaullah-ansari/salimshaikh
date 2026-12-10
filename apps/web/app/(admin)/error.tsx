"use client"

import { useEffect } from "react"
import { TriangleAlertIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

/**
 * Admin segment error boundary. The public site is unaffected; log the
 * digest for audit correlation and offer an in-place retry.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[admin-error]", error.digest ?? error.message)
  }, [error])

  return (
    <main
      id="main-content"
      className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
    >
      <div
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-3xl bg-destructive/10 text-destructive"
      >
        <TriangleAlertIcon className="size-8" />
      </div>
      <h1 className="mt-6 max-w-xl font-heading text-3xl/tight font-semibold tracking-tight text-balance text-foreground">
        The admin console hit an error.
      </h1>
      <p className="mt-4 max-w-md leading-relaxed text-pretty text-muted-foreground">
        No changes were saved. Retry — if this persists, note the time and
        contact the site owner.
      </p>
      <div className="mt-8">
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  )
}
