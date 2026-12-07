"use client"

import * as React from "react"
import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react"

import {
  FormAlert,
  FormField,
  PendingSubmitButton,
  describedByIds,
} from "./form-primitives"
import type { CrudActionState, HardDeleteFormAction } from "./types"

export function HardDeleteDialog({
  id,
  title,
  entityLabel,
  action,
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onDeleted,
}: {
  id: string
  /** Exact confirmation string (title, degree, or question). */
  title: string
  entityLabel: string
  action: HardDeleteFormAction
  trigger?: React.ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onDeleted?: (deletedTitle: string) => void
}) {
  const router = useRouter()
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = controlledOnOpenChange ?? setUncontrolledOpen

  const [state, setState] = useState<CrudActionState>(null)
  const [pending, startTransition] = useTransition()
  const [confirmTitle, setConfirmTitle] = useState("")
  const [copied, setCopied] = useState(false)
  const cancelRef = useRef<HTMLButtonElement | null>(null)

  const matches =
    confirmTitle.trim() === title.trim() && title.trim().length > 0

  useEffect(() => {
    if (!open) {
      setConfirmTitle("")
      setCopied(false)
      setState(null)
    }
  }, [open])

  // Imperative submit (not useActionState + effect): deleting the last row
  // revalidates the list in the same flight payload, unmounting the table into
  // its empty state before a post-render effect would ever observe `state.ok`.
  // `onDeleted` notifies the workspace-level provider in AdminLayout directly.
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Button stays disabled until `matches`, but never short-circuit submits here:
    // the server is the authoritative exact-title + ARCHIVED guard and returns
    // inline `confirmTitle` errors if a submit bypasses the disabled button.
    if (pending) return
    setState(null)
    const deletedTitle = title
    const formData = new FormData()
    formData.set("id", id)
    formData.set("confirmTitle", confirmTitle)

    startTransition(async () => {
      const result = await action(null, formData)
      if (result?.ok) {
        setState(null)
        setConfirmTitle("")
        onDeleted?.(deletedTitle)
        setOpen(false)
        router.refresh()
      } else {
        setState(result)
      }
    })
  }

  async function copyTitle() {
    try {
      await navigator.clipboard.writeText(title)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard unavailable (permissions): user can still select the code text.
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger ? <AlertDialogTrigger render={trigger} /> : null}
      <AlertDialogContent initialFocus={cancelRef}>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          <input type="hidden" name="id" value={id} />

          <AlertDialogHeader>
            <span
              aria-hidden="true"
              className="mb-1 flex size-10 items-center justify-center rounded-full bg-destructive/15 text-destructive"
            >
              <TriangleAlertIcon className="size-5" />
            </span>
            <AlertDialogTitle>
              Permanently delete this {entityLabel.toLowerCase()}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. The record and its audit-linked history
              reference will be removed permanently. Media files are never
              deleted by this action.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <FormAlert state={state} />

          <div className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-3.5">
            <span className="text-xs font-medium text-muted-foreground">
              Type this exact title to confirm:
            </span>
            <div className="flex items-start justify-between gap-2">
              <code className="min-w-0 flex-1 text-sm font-semibold break-words select-all">
                {title}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={copyTitle}
                aria-label={copied ? "Title copied" : "Copy title to clipboard"}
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
            id="confirm-delete-title"
            label="Confirmation title"
            required
            error={
              state && !state.ok
                ? state.fieldErrors?.confirmTitle?.[0]
                : undefined
            }
          >
            <Input
              id="confirm-delete-title"
              name="confirmTitle"
              value={confirmTitle}
              onChange={(event) => setConfirmTitle(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={400}
              placeholder="Paste or type the exact title"
              aria-invalid={
                Boolean(
                  state && !state.ok && state.fieldErrors?.confirmTitle
                ) || undefined
              }
              aria-describedby={describedByIds("confirm-delete-title", {
                error: Boolean(
                  state && !state.ok && state.fieldErrors?.confirmTitle
                ),
              })}
            />
          </FormField>

          <AlertDialogFooter>
            <AlertDialogCancel
              ref={cancelRef}
              className="cursor-pointer rounded-full"
            >
              Cancel
            </AlertDialogCancel>
            <PendingSubmitButton
              variant="destructive"
              disabled={!matches || pending}
              isPending={pending}
              pendingLabel="Deleting…"
            >
              Permanently delete
            </PendingSubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
