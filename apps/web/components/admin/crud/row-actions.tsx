"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Status, StatusTransition } from "@workspace/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  ArchiveIcon,
  ExternalLinkIcon,
  FilePenLineIcon,
  GlobeIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"

import type { MutationFailure, MutationNoticeState } from "./mutation-feedback"
import type { StatusTransitionAction } from "./types"

export function RowActions({
  id,
  title,
  status,
  entityLabel,
  editHref,
  publicHref,
  transitionAction,
  onRequestHardDelete,
  onFailure,
  onAnnounce,
  onSuccess,
}: {
  id: string
  title: string
  status: Status
  entityLabel: string
  editHref: string
  publicHref?: string | null
  transitionAction: StatusTransitionAction
  onRequestHardDelete: () => void
  onFailure: (failure: MutationFailure) => void
  onAnnounce?: (message: string) => void
  onSuccess?: (notice: MutationNoticeState) => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function runTransition(transition: StatusTransition, successMessage: string) {
    startTransition(async () => {
      const result = await transitionAction({ id, transition })
      if (result.ok) {
        router.refresh()
        onAnnounce?.(successMessage)
        onSuccess?.({
          kind: "success",
          title: successMessage,
          action:
            transition === "ARCHIVE"
              ? {
                  label: "Undo",
                  onAction: async () => {
                    const undone = await transitionAction({
                      id,
                      transition: "RESTORE",
                    })
                    if (undone.ok) {
                      router.refresh()
                      onAnnounce?.(`Restored "${title}" to drafts.`)
                      onSuccess?.({
                        kind: "success",
                        title: `Restored "${title}" to drafts.`,
                      })
                    } else {
                      onFailure({
                        error: undone.error,
                        correlationId: undone.correlationId,
                      })
                    }
                  },
                }
              : undefined,
        })
      } else {
        onFailure({
          error: result.error,
          correlationId: result.correlationId,
        })
      }
    })
  }

  const singular = entityLabel.toLowerCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={pending}
            className="cursor-pointer rounded-full"
          >
            {pending ? (
              <Loader2Icon
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <MoreHorizontalIcon aria-hidden="true" />
            )}
            <span className="sr-only">Actions for {title}</span>
          </Button>
        }
      />
      <DropdownMenuContent align="end" sideOffset={6} className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate text-popover-foreground/80">
            {title}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href={editHref} />}>
          <FilePenLineIcon aria-hidden="true" />
          Edit {singular}
        </DropdownMenuItem>
        {publicHref && status === "PUBLISHED" ? (
          <DropdownMenuItem
            render={
              <Link
                href={publicHref}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <ExternalLinkIcon aria-hidden="true" />
            View public
            <span className="sr-only"> (opens in new tab)</span>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        {status === "DRAFT" ? (
          <DropdownMenuItem
            onClick={() => runTransition("PUBLISH", `Published "${title}".`)}
          >
            <GlobeIcon aria-hidden="true" />
            Publish
          </DropdownMenuItem>
        ) : null}
        {status === "PUBLISHED" ? (
          <DropdownMenuItem
            onClick={() =>
              runTransition("DRAFT", `Moved "${title}" to drafts.`)
            }
          >
            <FilePenLineIcon aria-hidden="true" />
            Move to draft
          </DropdownMenuItem>
        ) : null}
        {status !== "ARCHIVED" ? (
          <DropdownMenuItem
            onClick={() => runTransition("ARCHIVE", `Archived "${title}".`)}
          >
            <ArchiveIcon aria-hidden="true" />
            Archive
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onClick={() =>
              runTransition("RESTORE", `Restored "${title}" to drafts.`)
            }
          >
            <RotateCcwIcon aria-hidden="true" />
            Restore to drafts
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={status !== "ARCHIVED"}
          title={
            status !== "ARCHIVED"
              ? "Archive this item first to permanently delete it"
              : undefined
          }
          onClick={onRequestHardDelete}
        >
          <Trash2Icon aria-hidden="true" />
          Delete permanently…
          {status !== "ARCHIVED" ? (
            <span className="sr-only"> (archive first)</span>
          ) : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
