"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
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

/**
 * Shared error-prevention guard for any stateful editor (forms AND reorder mode):
 * - `beforeunload` for hard navigation / tab close / reload
 * - Document-level capture listener so sidebar, topbar, breadcrumb, and cancel
 *   `<Link>`s (client-side navigations that bypass `beforeunload`) ask first.
 */
export function UnsavedChangesGuard({
  isDirty,
  onDiscard,
  title = "Discard unsaved changes?",
  description = "You have edits that have not been saved. Leaving this page will discard them permanently.",
  stayLabel = "Keep editing",
}: {
  isDirty: boolean
  onDiscard: () => void
  title?: string
  description?: string
  stayLabel?: string
}) {
  const router = useRouter()
  const [discardOpen, setDiscardOpen] = useState(false)
  const pendingHrefRef = useRef<string>("/admin")
  const dirtyRef = useRef(isDirty)
  dirtyRef.current = isDirty
  const openRef = useRef(discardOpen)
  openRef.current = discardOpen

  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [isDirty])

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (!dirtyRef.current || openRef.current || event.defaultPrevented) return
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      const target = event.target as HTMLElement | null
      const anchor = target?.closest<HTMLAnchorElement>("a[href]")
      if (
        !anchor ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.closest('[role="dialog"], [role="alertdialog"]')
      ) {
        return
      }
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      pendingHrefRef.current = `${url.pathname}${url.search}${url.hash}`
      setDiscardOpen(true)
    }
    document.addEventListener("click", onDocumentClick, true)
    return () => document.removeEventListener("click", onDocumentClick, true)
  }, [])

  return (
    <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="cursor-pointer rounded-full">
            {stayLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="cursor-pointer rounded-full"
            onClick={() => {
              onDiscard()
              router.push(pendingHrefRef.current)
            }}
          >
            Discard changes
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
