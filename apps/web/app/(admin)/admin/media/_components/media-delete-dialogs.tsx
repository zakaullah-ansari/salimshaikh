"use client"

import { useEffect, useId, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  hardDeleteMediaAction,
  restoreMediaAction,
  trashMediaAction,
} from "@workspace/actions/media"
import type { ActionResult, MediaListItem } from "@workspace/schemas"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  CheckIcon,
  CopyIcon,
  Loader2Icon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react"

import {
  FormAlert,
  FormField,
  describedByIds,
} from "@/components/admin/crud/form-primitives"
import { useAdminNotice } from "@/components/admin/crud/notice-provider"

export function TrashMediaDialog({
  item,
  open,
  onOpenChange,
}: {
  item: MediaListItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const notify = useAdminNotice()
  const [state, setState] = useState<ActionResult<unknown> | null>(null)
  const [pending, startTransition] = useTransition()
  const cancelRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (open) setState(null)
  }, [open])

  if (!item) return null
  const blocked = item.references.length > 0

  function confirmTrash() {
    if (!item || pending || blocked) return
    const target = item
    setState(null)
    startTransition(async () => {
      const result = await trashMediaAction({ id: target.id })
      if (!result.ok) {
        setState(result)
        return
      }
      onOpenChange(false)
      notify({
        kind: "success",
        title: "Moved to trash",
        description: target.filename,
        action: {
          label: "Undo",
          onAction: async () => {
            const restored = await restoreMediaAction({ id: target.id })
            if (restored.ok) {
              notify({
                kind: "success",
                title: "Restored to library",
                description: target.filename,
              })
              router.refresh()
            } else {
              notify({
                kind: "error",
                error: restored.error,
                correlationId: restored.correlationId,
              })
            }
          },
        },
      })
      router.refresh()
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => !pending && onOpenChange(next)}
    >
      <AlertDialogContent initialFocus={cancelRef}>
        <AlertDialogHeader>
          <AlertDialogTitle>Move “{item.filename}” to trash?</AlertDialogTitle>
          <AlertDialogDescription>
            Trashed files disappear from media pickers and stop resolving on
            public pages. You can restore the record from Trash later; the
            stored object is not removed yet.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {blocked ? (
          <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
            This file is referenced by {item.references.length} item
            {item.references.length === 1 ? "" : "s"} and cannot be trashed yet.
          </p>
        ) : null}
        <FormAlert state={state} />
        <AlertDialogFooter>
          <AlertDialogCancel
            ref={cancelRef}
            disabled={pending}
            className="cursor-pointer rounded-full"
          >
            Cancel
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={pending || blocked}
            onClick={confirmTrash}
            className="cursor-pointer rounded-full"
          >
            {pending ? (
              <Loader2Icon
                data-icon="inline-start"
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            )}
            Move to trash
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function HardDeleteMediaDialog({
  item,
  open,
  onOpenChange,
}: {
  item: MediaListItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const notify = useAdminNotice()
  const uid = useId()
  const [confirmFilename, setConfirmFilename] = useState("")
  const [copied, setCopied] = useState(false)
  const [state, setState] = useState<ActionResult<unknown> | null>(null)
  const [pending, startTransition] = useTransition()
  const cancelRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (open) {
      setConfirmFilename("")
      setCopied(false)
      setState(null)
    }
  }, [open])

  if (!item) return null

  const matches =
    confirmFilename.trim() === item.filename.trim() &&
    item.filename.trim().length > 0
  const fieldError =
    state && !state.ok ? state.fieldErrors?.confirmFilename?.[0] : undefined
  const inputId = `${uid}-confirm-filename`

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!item || pending) return
    const target = item
    setState(null)
    startTransition(async () => {
      const result = await hardDeleteMediaAction({
        id: target.id,
        confirmFilename,
      })
      if (!result.ok) {
        setState(result)
        return
      }
      onOpenChange(false)
      if (result.data.objectDeleteFailed) {
        notify({
          kind: "error",
          error: `${target.filename} was removed from the library, but deleting the stored object failed. The orphan cleanup was logged on the server.`,
        })
      } else if (!result.data.objectRemoved) {
        notify({
          kind: "success",
          title: "Library record permanently deleted",
          description:
            "Media storage is not configured in this environment, so no remote object delete was attempted.",
        })
      } else {
        notify({
          kind: "success",
          title: "Permanently deleted",
          description: `${target.filename} and its stored object were removed.`,
        })
      }
      router.refresh()
    })
  }

  async function copyFilename() {
    try {
      await navigator.clipboard.writeText(item!.filename)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Filename remains selectable.
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => !pending && onOpenChange(next)}
    >
      <AlertDialogContent initialFocus={cancelRef}>
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          <AlertDialogHeader>
            <span
              aria-hidden="true"
              className="mb-1 flex size-10 items-center justify-center rounded-full bg-destructive/15 text-destructive"
            >
              <TriangleAlertIcon className="size-5" />
            </span>
            <AlertDialogTitle>
              Permanently delete this media file?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. The library record is deleted first (still
              blocked if anything references it), then its object is removed
              from Cloudflare R2.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <FormAlert state={state} />

          <div className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-3.5">
            <span className="text-xs font-medium text-muted-foreground">
              Type this exact filename to confirm:
            </span>
            <div className="flex items-start justify-between gap-2">
              <code className="min-w-0 flex-1 text-sm font-semibold break-words select-all">
                {item.filename}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => void copyFilename()}
                aria-label={copied ? "Filename copied" : "Copy filename"}
                className="shrink-0 cursor-pointer rounded-full"
              >
                {copied ? (
                  <CheckIcon
                    aria-hidden="true"
                    className="text-primary-strong"
                  />
                ) : (
                  <CopyIcon aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          <FormField
            id={inputId}
            label="Confirmation filename"
            required
            error={fieldError}
          >
            <Input
              id={inputId}
              name="confirmFilename"
              value={confirmFilename}
              onChange={(event) => setConfirmFilename(event.target.value)}
              disabled={pending}
              autoComplete="off"
              spellCheck={false}
              maxLength={180}
              placeholder="Paste or type the exact filename"
              aria-invalid={Boolean(fieldError) || undefined}
              aria-describedby={describedByIds(inputId, {
                error: Boolean(fieldError),
              })}
            />
          </FormField>

          <AlertDialogFooter>
            <AlertDialogCancel
              ref={cancelRef}
              disabled={pending}
              className="cursor-pointer rounded-full"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="submit"
              variant="destructive"
              disabled={pending || !matches}
              className="cursor-pointer rounded-full"
            >
              {pending ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              )}
              Delete permanently
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
