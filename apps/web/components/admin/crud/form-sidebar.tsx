"use client"

import Link from "next/link"
import type { Status } from "@workspace/schemas"
import { buttonVariants } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"
import { Separator } from "@workspace/ui/components/separator"
import { cn } from "@workspace/ui/lib/utils"
import { GlobeIcon, SaveIcon } from "lucide-react"

import { PendingSubmitButton } from "./form-primitives"
import { useCrudForm } from "./form-shell"
import { StatusBadge } from "./status-badge"

const STATUS_OPTIONS: {
  value: Exclude<Status, "ARCHIVED">
  label: string
  description: string
}[] = [
  {
    value: "DRAFT",
    label: "Draft",
    description: "Only visible to admins",
  },
  {
    value: "PUBLISHED",
    label: "Published",
    description: "Visible on the public site",
  },
]

function formatTimestamp(value?: Date | string | null): string | null {
  if (!value) return null
  const date = typeof value === "string" ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date)
}

/**
 * Sticky publish/status sidebar for `<CrudForm withSidebar>`.
 * Submits a controlled `status` input so both primary & secondary buttons
 * create/update with the exact status shown in the sidebar.
 */
export function FormSidebar({
  cancelHref,
  mode,
  entityLabel,
  updatedAt,
  publishedAt,
  allowPublish = true,
  showVisibility = true,
  cardTitle,
  cardDescription,
  saveLabel,
  savePendingLabel,
  extra,
}: {
  cancelHref: string
  mode: "create" | "edit"
  entityLabel: string
  updatedAt?: Date | string | null
  publishedAt?: Date | string | null
  allowPublish?: boolean
  /** False for singletons whose input schema has no `status` field (Settings). */
  showVisibility?: boolean
  cardTitle?: string
  cardDescription?: string
  /** Overrides the non-archived primary button label (e.g. `"Save settings"`). */
  saveLabel?: string
  savePendingLabel?: string
  extra?: React.ReactNode
}) {
  const { status, setStatus, isDirty, fieldErrors } = useCrudForm()
  const updatedLabel = formatTimestamp(updatedAt)
  const publishedLabel = formatTimestamp(publishedAt)
  const isArchived = status === "ARCHIVED"

  return (
    <aside
      aria-label="Publishing options"
      className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6"
    >
      {showVisibility ? (
        <input type="hidden" name="status" value={status} />
      ) : null}

      <Card className="rounded-3xl bg-card/80 shadow-none">
        <CardHeader className="gap-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle>
              {cardTitle ?? (showVisibility ? "Visibility" : "Summary")}
            </CardTitle>
            <StatusBadge status={status} />
          </div>
          <CardDescription>
            {cardDescription ??
              (isArchived && showVisibility
                ? "This item is archived. Restore it before publishing again."
                : showVisibility
                  ? `Choose where this ${entityLabel.toLowerCase()} appears.`
                  : `Review and save your ${entityLabel.toLowerCase()} changes.`)}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {showVisibility && !isArchived ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">
                Publication status for {entityLabel.toLowerCase()}
              </legend>
              {STATUS_OPTIONS.filter(
                (option) => allowPublish || option.value === "DRAFT"
              ).map((option) => {
                const selected = status === option.value
                const id = `status-${option.value.toLowerCase()}`
                return (
                  <Label
                    key={option.value}
                    htmlFor={id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                      selected
                        ? "border-primary/40 bg-primary-soft/50"
                        : "hover:bg-muted/50"
                    )}
                  >
                    <input
                      id={id}
                      type="radio"
                      value={option.value}
                      checked={selected}
                      onChange={() => setStatus(option.value)}
                      className="mt-0.5 size-4 shrink-0 accent-(--primary-strong)"
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium">
                        {option.label}
                      </span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </Label>
                )
              })}
            </fieldset>
          ) : null}
          {fieldErrors?.status?.[0] ? (
            <p className="text-xs font-medium text-destructive-strong">
              {fieldErrors.status[0]}
            </p>
          ) : null}

          {isDirty ? (
            <p
              className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-300"
              role="status"
            >
              Unsaved changes
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <PendingSubmitButton
              pendingLabel={
                savePendingLabel ??
                (mode === "create" ? "Creating…" : "Saving…")
              }
            >
              {status === "PUBLISHED" ? (
                <GlobeIcon aria-hidden="true" />
              ) : (
                <SaveIcon aria-hidden="true" />
              )}
              {isArchived && showVisibility
                ? "Save changes (stays archived)"
                : saveLabel
                  ? saveLabel
                  : status === "PUBLISHED"
                    ? mode === "create"
                      ? "Publish"
                      : "Save & keep published"
                    : mode === "create"
                      ? "Create draft"
                      : "Save changes"}
            </PendingSubmitButton>
            <Link
              href={cancelHref}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full rounded-full"
              )}
            >
              Cancel
            </Link>
          </div>
        </CardContent>
      </Card>

      {updatedLabel || publishedLabel ? (
        <Card size="sm" className="rounded-3xl bg-card/60 shadow-none">
          <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
            {publishedLabel ? (
              <div className="flex flex-col gap-0.5">
                <span className="font-medium text-foreground">
                  First published
                </span>
                <time>{publishedLabel} IST</time>
              </div>
            ) : null}
            {publishedLabel && updatedLabel ? <Separator /> : null}
            {updatedLabel ? (
              <div className="flex flex-col gap-0.5">
                <span className="font-medium text-foreground">
                  Last updated
                </span>
                <time>{updatedLabel} IST</time>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {extra}
    </aside>
  )
}
