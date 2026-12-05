"use client"

import { useCallback, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Status } from "@workspace/schemas"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  Loader2Icon,
  RotateCcwIcon,
  SaveIcon,
} from "lucide-react"

import {
  MutationNotice,
  type MutationFailure,
  type MutationNoticeState,
} from "./mutation-feedback"
import { StatusBadge } from "./status-badge"
import { UnsavedChangesGuard } from "./unsaved-changes-guard"
import type { ReorderAction } from "./types"

export interface ReorderItemData {
  id: string
  title: string
  subtitle?: string | null
  status: Status
}

function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= list.length ||
    to >= list.length
  ) {
    return [...list]
  }
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

/**
 * Keyboard-first reorder list (Up/Down buttons) with HTML5 drag-and-drop.
 * Explicit Save / Reset commits `{ items: [{ id, order }] }` atomically.
 */
export function ReorderList({
  items,
  entityPlural,
  reorderAction,
}: {
  items: ReorderItemData[]
  entityPlural: string
  reorderAction: ReorderAction
}) {
  const router = useRouter()
  const serverKey = items.map((item) => item.id).join("|")
  const [ordered, setOrdered] = useState<ReorderItemData[]>(items)
  const [baselineIds, setBaselineIds] = useState<string>(serverKey)
  const [seenServerKey, setSeenServerKey] = useState<string>(serverKey)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState("")
  const [notice, setNotice] = useState<MutationNoticeState | null>(null)
  const dismissNotice = useCallback(() => setNotice(null), [])
  const setFailure = (failure: MutationFailure) =>
    setNotice({ kind: "error", ...failure })
  const [pending, startTransition] = useTransition()

  const isDirty = ordered.map((item) => item.id).join("|") !== baselineIds

  // Adopt refreshed server rows only when the user has no unsaved local moves.
  if (serverKey !== seenServerKey) {
    setSeenServerKey(serverKey)
    if (!isDirty) {
      setOrdered(items)
      setBaselineIds(serverKey)
    }
  }

  function commitMove(from: number, to: number) {
    const next = moveItem(ordered, from, to)
    if (next.every((item, index) => item.id === ordered[index]?.id)) return
    setOrdered(next)
    const moved = next[to]!
    setAnnouncement(
      `Moved "${moved.title}" to position ${to + 1} of ${next.length}. Save order to apply.`
    )
  }

  function saveOrder() {
    if (!isDirty || ordered.length === 0) return
    const snapshot = ordered
    startTransition(async () => {
      const result = await reorderAction({
        items: snapshot.map((item, order) => ({ id: item.id, order })),
      })
      if (result.ok) {
        setBaselineIds(snapshot.map((item) => item.id).join("|"))
        const msg = `Saved new order for ${entityPlural.toLowerCase()}.`
        setAnnouncement(msg)
        setNotice({ kind: "success", title: msg })
        router.refresh()
      } else {
        setFailure({
          error: result.error,
          correlationId: result.correlationId,
        })
      }
    })
  }

  function resetOrder() {
    setOrdered(items)
    setBaselineIds(items.map((item) => item.id).join("|"))
    setAnnouncement("Order reset.")
  }

  const discardGuard = (
    <UnsavedChangesGuard
      isDirty={isDirty && !pending}
      onDiscard={() => setOrdered(items)}
      description="You have unsaved order changes. Leaving this page will discard your new arrangement."
      stayLabel="Keep reordering"
    />
  )

  if (items.length === 0) return discardGuard

  return (
    <div className="flex flex-col gap-4">
      <span className="sr-only" aria-live="polite" role="status">
        {announcement}
      </span>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Drag rows or use the move up / move down buttons, then save the new
          order. Positions are stored as dense 0-based indices.
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isDirty || pending}
            onClick={resetOrder}
            className="cursor-pointer rounded-full"
          >
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            Reset
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!isDirty || pending}
            onClick={saveOrder}
            aria-busy={pending || undefined}
            className="cursor-pointer rounded-full"
          >
            {pending ? (
              <Loader2Icon
                data-icon="inline-start"
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {pending ? "Saving order…" : "Save order"}
          </Button>
        </div>
      </div>

      <ol
        aria-label={`Reorder ${entityPlural.toLowerCase()}`}
        className="flex flex-col gap-2"
      >
        {ordered.map((item, index) => (
          <li
            key={item.id}
            draggable={!pending}
            onDragStart={(event) => {
              setDragIndex(index)
              event.dataTransfer.effectAllowed = "move"
              event.dataTransfer.setData("text/plain", String(index))
            }}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = "move"
              if (dragIndex !== null && dropIndex !== index) setDropIndex(index)
            }}
            onDrop={(event) => {
              event.preventDefault()
              const from =
                dragIndex ??
                Number.parseInt(event.dataTransfer.getData("text/plain"), 10)
              if (Number.isInteger(from)) commitMove(from, index)
              setDragIndex(null)
              setDropIndex(null)
            }}
            onDragEnd={() => {
              setDragIndex(null)
              setDropIndex(null)
            }}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-2xl border bg-card/80 p-3 transition-colors sm:p-4",
              dragIndex === index && "opacity-50",
              dropIndex === index &&
                dragIndex !== null &&
                dragIndex !== index &&
                "border-primary ring-2 ring-primary/30"
            )}
          >
            <GripVerticalIcon
              aria-hidden="true"
              className="hidden size-4 shrink-0 cursor-grab text-muted-foreground sm:block"
            />
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{item.title}</p>
              {item.subtitle ? (
                <p className="truncate text-xs text-muted-foreground">
                  {item.subtitle}
                </p>
              ) : null}
            </div>
            <StatusBadge
              status={item.status}
              className="hidden sm:inline-flex"
            />
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={index === 0 || pending}
                onClick={() => commitMove(index, index - 1)}
                aria-label={`Move ${item.title} up`}
                className="cursor-pointer rounded-full"
              >
                <ArrowUpIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={index === ordered.length - 1 || pending}
                onClick={() => commitMove(index, index + 1)}
                aria-label={`Move ${item.title} down`}
                className="cursor-pointer rounded-full"
              >
                <ArrowDownIcon aria-hidden="true" />
              </Button>
            </div>
          </li>
        ))}
      </ol>

      {discardGuard}
      <MutationNotice notice={notice} onDismiss={dismissNotice} />
    </div>
  )
}
