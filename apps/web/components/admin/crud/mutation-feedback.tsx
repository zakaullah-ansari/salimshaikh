"use client"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { CircleAlertIcon, XIcon } from "lucide-react"

export interface MutationFailure {
  error: string
  correlationId?: string
}

/** Dismissible floating error notice for row/bulk mutations (no focus theft). */
export function MutationNotice({
  failure,
  onDismiss,
}: {
  failure: MutationFailure | null
  onDismiss: () => void
}) {
  if (!failure) return null
  return (
    <div className="pointer-events-none fixed inset-x-4 top-20 z-50 flex justify-end sm:inset-x-auto sm:end-6">
      <Alert
        variant="destructive"
        role="alert"
        className="pointer-events-auto w-full max-w-sm bg-popover pe-11 shadow-2xl"
      >
        <CircleAlertIcon aria-hidden="true" />
        <AlertTitle>Action could not be completed</AlertTitle>
        <AlertDescription>
          {failure.error}
          {failure.correlationId ? (
            <>
              <br />
              Reference: <code>{failure.correlationId}</code>
            </>
          ) : null}
        </AlertDescription>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss error notification"
          onClick={onDismiss}
          className="absolute end-2 top-2 cursor-pointer rounded-full"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </Alert>
    </div>
  )
}
