"use client"

import { useEffect, useState, useTransition } from "react"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  Loader2Icon,
  XIcon,
} from "lucide-react"

export interface MutationFailure {
  error: string
  correlationId?: string
}

export interface NoticeAction {
  label: string
  onAction: () => void | Promise<void>
}

export type MutationNoticeState =
  | ({ kind: "error" } & MutationFailure)
  | {
      kind: "success"
      title: string
      description?: string
      action?: NoticeAction
    }

/**
 * Non-blocking floating feedback (no focus theft):
 * - Errors persist until dismissed (`role="alert"`).
 * - Success notices auto-dismiss (8s with action, 5s without), paused on
 *   hover/focus so keyboard & screen-reader users never lose an Undo button.
 */
export function MutationNotice({
  notice,
  onDismiss,
}: {
  notice: MutationNoticeState | null
  onDismiss: () => void
}) {
  const [paused, setPaused] = useState(false)
  const [actionPending, startAction] = useTransition()

  useEffect(() => {
    if (!notice || notice.kind !== "success" || paused || actionPending) return
    const timeout = window.setTimeout(onDismiss, notice.action ? 8_000 : 5_000)
    return () => window.clearTimeout(timeout)
  }, [notice, paused, actionPending, onDismiss])

  if (!notice) return null
  const isError = notice.kind === "error"

  return (
    <div className="pointer-events-none fixed inset-x-4 top-20 z-50 flex justify-end sm:inset-x-auto sm:end-6">
      <Alert
        variant={isError ? "destructive" : "default"}
        role={isError ? "alert" : "status"}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className={cn(
          "pointer-events-auto w-full max-w-sm bg-popover pe-11 shadow-2xl",
          !isError && "border-primary/25"
        )}
      >
        {isError ? (
          <CircleAlertIcon aria-hidden="true" />
        ) : (
          <CheckCircle2Icon
            aria-hidden="true"
            className="text-primary-strong"
          />
        )}
        <AlertTitle>
          {isError ? "Action could not be completed" : notice.title}
        </AlertTitle>
        <AlertDescription>
          {isError ? (
            <>
              {notice.error}
              {notice.correlationId ? (
                <>
                  <br />
                  Reference: <code>{notice.correlationId}</code>
                </>
              ) : null}
            </>
          ) : (
            notice.description
          )}
        </AlertDescription>

        {!isError && notice.action ? (
          <div className="col-start-2 pt-1">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={actionPending}
              onClick={() => {
                const run = notice.action?.onAction
                // Dismiss FIRST: `onAction` sets a follow-up Restored/error notice;
                // dismissing after `await` would batch-erase that new notice.
                onDismiss()
                if (run) {
                  startAction(async () => {
                    await run()
                  })
                }
              }}
              className="cursor-pointer rounded-full"
            >
              {actionPending ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              {notice.action.label}
            </Button>
          </div>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={
            isError ? "Dismiss error notification" : "Dismiss notification"
          }
          onClick={onDismiss}
          className="absolute end-2 top-2 cursor-pointer rounded-full"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </Alert>
    </div>
  )
}
