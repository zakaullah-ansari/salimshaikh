"use client"

import * as React from "react"
import { useState } from "react"
import type { Status } from "@workspace/schemas"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { RefreshCwIcon } from "lucide-react"

import { ArchivedNotice } from "./fields"
import { CrudForm, useCrudForm } from "./form-shell"
import { FormSidebar } from "./form-sidebar"
import type { CrudActionState, CrudFormAction } from "./types"

function StaleRevisionBanner({ entityLabel }: { entityLabel: string }) {
  const { state, markClean } = useCrudForm()
  const [confirmOpen, setConfirmOpen] = useState(false)
  if (!state || state.ok || !/another tab|another session/i.test(state.error)) {
    return null
  }
  const singular = entityLabel.toLowerCase()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-600/30 bg-amber-500/10 px-4 py-3 text-sm">
      <p className="text-pretty text-amber-950 dark:text-amber-200">
        A newer saved version exists. Reload to pick up its revision token, then
        re-apply any edits you still need.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setConfirmOpen(true)}
        className="shrink-0 cursor-pointer rounded-full"
      >
        <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
        Reload saved version
      </Button>

      {/* Full reload (not same-URL <Link>): Next client nav to the current URL
          does not refetch RSC data, and beforeunload must be cleared first. */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Discard edits and reload saved {singular}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Unsaved changes in this tab will be replaced by the latest saved{" "}
              {singular} from the database. Nothing already saved is deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer rounded-full">
              Keep editing
            </AlertDialogCancel>
            <AlertDialogAction
              className="cursor-pointer rounded-full"
              onClick={() => {
                markClean()
                // Next tick lets CrudForm detach `beforeunload` before reloading.
                window.setTimeout(() => window.location.reload(), 0)
              }}
            >
              Discard &amp; reload
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/**
 * Shared shell for `key="default"` singleton editors (`/admin/profile`,
 * `/admin/settings`): CAS revision token, stale-revision recovery, archived
 * banner, unsaved-changes guard, and sticky save sidebar.
 */
export function SingletonForm<
  TState extends CrudActionState = CrudActionState,
>({
  action,
  entityLabel,
  status = "PUBLISHED",
  expectedUpdatedAt = "",
  updatedAt,
  showVisibility = true,
  allowArchivedNotice = false,
  cardTitle,
  cardDescription,
  saveLabel,
  savePendingLabel,
  sidebarExtra,
  children,
}: {
  action: CrudFormAction<TState>
  basePath: string
  entityLabel: string
  status?: Status
  /** `item.updatedAt.toISOString()`, or `""` when never persisted. */
  expectedUpdatedAt?: string
  updatedAt?: Date | string | null
  showVisibility?: boolean
  allowArchivedNotice?: boolean
  cardTitle?: string
  cardDescription?: string
  saveLabel?: string
  savePendingLabel?: string
  sidebarExtra?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <CrudForm<TState>
      action={action}
      defaultStatus={status}
      titleFieldName="name"
    >
      <input type="hidden" name="expectedUpdatedAt" value={expectedUpdatedAt} />
      <div className="flex min-w-0 flex-col gap-6">
        <StaleRevisionBanner entityLabel={entityLabel} />
        {allowArchivedNotice ? (
          <ArchivedNotice entityLabel={entityLabel} />
        ) : null}
        {children}
      </div>
      <FormSidebar
        cancelHref="/admin"
        mode="edit"
        entityLabel={entityLabel}
        updatedAt={updatedAt}
        showVisibility={showVisibility}
        cardTitle={cardTitle}
        cardDescription={cardDescription}
        saveLabel={saveLabel}
        savePendingLabel={savePendingLabel}
        extra={sidebarExtra}
      />
    </CrudForm>
  )
}
