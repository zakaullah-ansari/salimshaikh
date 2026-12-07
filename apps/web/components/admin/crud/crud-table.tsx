"use client"

import * as React from "react"
import { useMemo, useCallback, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type {
  BulkTransition,
  ParsedListQuery,
  Status,
} from "@workspace/schemas"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import {
  ArchiveIcon,
  FilePenLineIcon,
  GlobeIcon,
  Loader2Icon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react"

import { SortableHeader } from "./sortable-header"
import { EmptyState } from "./empty-state"
import { HardDeleteDialog } from "./hard-delete-dialog"
import type { MutationFailure } from "./mutation-feedback"
import { useAdminNotice } from "./notice-provider"
import { RowActions } from "./row-actions"
import { StatusBadge } from "./status-badge"
import type {
  BulkTransitionAction,
  HardDeleteFormAction,
  StatusTransitionAction,
} from "./types"

export interface CrudRow {
  id: string
  status: Status
}

export interface CrudColumn<TRow extends CrudRow> {
  key: string
  label: string
  sortKey?: string
  className?: string
  headerClassName?: string
  cell: (row: TRow) => React.ReactNode
}

export interface CrudTableProps<TRow extends CrudRow> {
  rows: TRow[]
  getRowTitle: (row: TRow) => string
  basePath: string
  query: ParsedListQuery
  entityLabel: string
  entityPlural: string
  columns: CrudColumn<TRow>[]
  transitionAction: StatusTransitionAction
  hardDeleteAction: HardDeleteFormAction
  bulkAction?: BulkTransitionAction
  getPublicHref?: (row: TRow) => string | null
  showStatusColumn?: boolean
  selectable?: boolean
  emptyState?: React.ReactNode
}

export function CrudTable<TRow extends CrudRow>({
  rows,
  getRowTitle,
  basePath,
  query,
  entityLabel,
  entityPlural,
  columns,
  transitionAction,
  hardDeleteAction,
  bulkAction,
  getPublicHref,
  showStatusColumn = true,
  selectable = Boolean(bulkAction),
  emptyState,
}: CrudTableProps<TRow>) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string
    title: string
  } | null>(null)
  const setNotice = useAdminNotice()
  const setFailure = useCallback(
    (failure: MutationFailure) => setNotice({ kind: "error", ...failure }),
    [setNotice]
  )
  const [announcement, setAnnouncement] = useState("")
  const [bulkPending, startBulkTransition] = useTransition()

  // Prune selection to rows still present after pagination/filter refreshes.
  const pageIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows])
  const effectiveSelected = useMemo(
    () => new Set([...selectedIds].filter((id) => pageIds.has(id))),
    [selectedIds, pageIds]
  )
  const selectedRows = useMemo(
    () => rows.filter((row) => effectiveSelected.has(row.id)),
    [rows, effectiveSelected]
  )

  const allSelected = effectiveSelected.size === rows.length && rows.length > 0
  const someSelected =
    effectiveSelected.size > 0 && effectiveSelected.size < rows.length

  const canPublish =
    selectedRows.length > 0 &&
    selectedRows.every((row) => row.status !== "ARCHIVED") &&
    selectedRows.some((row) => row.status === "DRAFT")
  const canDraft =
    selectedRows.length > 0 &&
    selectedRows.every((row) => row.status !== "ARCHIVED") &&
    selectedRows.some((row) => row.status === "PUBLISHED")
  const canArchive = selectedRows.some((row) => row.status !== "ARCHIVED")
  const canRestore =
    selectedRows.length > 0 &&
    selectedRows.every((row) => row.status === "ARCHIVED")
  const hasArchivedSelection = selectedRows.some(
    (row) => row.status === "ARCHIVED"
  )

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? new Set(rows.map((row) => row.id)) : new Set())
  }

  function toggleRow(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function runBulk(transition: BulkTransition, successMessage: string) {
    if (!bulkAction || selectedRows.length === 0) return
    const ids = selectedRows.map((row) => row.id)
    const restorableIds =
      transition === "ARCHIVE"
        ? selectedRows
            .filter((row) => row.status !== "ARCHIVED")
            .map((row) => row.id)
        : []
    startBulkTransition(async () => {
      const result = await bulkAction({ ids, transition })
      if (result.ok) {
        setSelectedIds(new Set())
        setAnnouncement(successMessage)
        router.refresh()
        setNotice({
          kind: "success",
          title: successMessage,
          action:
            restorableIds.length > 0
              ? {
                  label: "Undo",
                  onAction: async () => {
                    const undone = await bulkAction({
                      ids: restorableIds,
                      transition: "RESTORE",
                    })
                    if (undone.ok) {
                      router.refresh()
                      const msg = `Restored ${restorableIds.length} item(s) to drafts.`
                      setAnnouncement(msg)
                      setNotice({ kind: "success", title: msg })
                    } else {
                      setFailure({
                        error: undone.error,
                        correlationId: undone.correlationId,
                      })
                    }
                  },
                }
              : undefined,
        })
      } else {
        setFailure({
          error: result.error,
          correlationId: result.correlationId,
        })
      }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <span className="sr-only" aria-live="polite" role="status">
        {announcement}
      </span>

      {rows.length === 0 ? (
        (emptyState ?? (
          <EmptyState
            title={`No ${entityPlural.toLowerCase()} found`}
            description="Try clearing your search or status filters."
          />
        ))
      ) : (
        <>
          <div className="overflow-hidden rounded-3xl border bg-card">
            <Table containerClassName="max-w-full">
              <TableHeader>
                <TableRow>
                  {selectable ? (
                    <TableHead scope="col" className="w-12 ps-4">
                      <Checkbox
                        checked={allSelected}
                        indeterminate={someSelected}
                        onCheckedChange={(checked) =>
                          toggleAll(checked === true)
                        }
                        aria-label={`Select all ${entityPlural.toLowerCase()} on this page`}
                      />
                    </TableHead>
                  ) : null}
                  {columns.map((column) =>
                    column.sortKey ? (
                      <SortableHeader
                        key={column.key}
                        label={column.label}
                        sortKey={column.sortKey}
                        basePath={basePath}
                        query={query}
                        className={column.headerClassName}
                      />
                    ) : (
                      <TableHead
                        key={column.key}
                        scope="col"
                        className={column.headerClassName}
                      >
                        {column.label}
                      </TableHead>
                    )
                  )}
                  {showStatusColumn ? (
                    <TableHead scope="col">Status</TableHead>
                  ) : null}
                  <TableHead
                    scope="col"
                    className="sticky end-0 z-[2] w-14 bg-card text-end"
                  >
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const title = getRowTitle(row)
                  const selected = effectiveSelected.has(row.id)
                  return (
                    <TableRow
                      key={row.id}
                      data-state={selected ? "selected" : undefined}
                    >
                      {selectable ? (
                        <TableCell className="w-12 ps-4">
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(checked) =>
                              toggleRow(row.id, checked === true)
                            }
                            aria-label={`Select ${title}`}
                          />
                        </TableCell>
                      ) : null}
                      {columns.map((column) => (
                        <TableCell
                          key={column.key}
                          className={column.className}
                        >
                          {column.cell(row)}
                        </TableCell>
                      ))}
                      {showStatusColumn ? (
                        <TableCell>
                          <StatusBadge status={row.status} />
                        </TableCell>
                      ) : null}
                      <TableCell className="sticky end-0 z-[1] w-14 bg-card text-end shadow-[-8px_0_12px_-8px_var(--color-border)] after:pointer-events-none after:absolute after:inset-0 group-hover/row:after:bg-muted/40 group-data-[state=selected]/row:after:bg-primary-soft/50">
                        <RowActions
                          id={row.id}
                          title={title}
                          status={row.status}
                          entityLabel={entityLabel}
                          editHref={`${basePath}/${row.id}/edit`}
                          publicHref={getPublicHref?.(row)}
                          transitionAction={transitionAction}
                          onRequestHardDelete={() =>
                            setDeleteTarget({ id: row.id, title })
                          }
                          onFailure={setFailure}
                          onAnnounce={setAnnouncement}
                          onSuccess={setNotice}
                        />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {selectable && bulkAction && selectedRows.length > 0 ? (
            <div
              role="region"
              aria-label="Bulk actions"
              className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border bg-popover/95 p-3 shadow-2xl backdrop-blur sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-2 ps-1 text-sm">
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary-strong tabular-nums">
                  {selectedRows.length}
                </span>
                <span className="font-medium">
                  {selectedRows.length === 1
                    ? entityLabel.toLowerCase()
                    : entityPlural.toLowerCase()}{" "}
                  selected
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {bulkPending ? (
                  <Loader2Icon
                    className="size-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canPublish || bulkPending}
                  title={
                    hasArchivedSelection
                      ? "Restore archived items before publishing"
                      : undefined
                  }
                  onClick={() =>
                    runBulk(
                      "PUBLISH",
                      `Published ${selectedRows.length} item(s).`
                    )
                  }
                  className="cursor-pointer rounded-full"
                >
                  <GlobeIcon data-icon="inline-start" aria-hidden="true" />
                  Publish
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canDraft || bulkPending}
                  title={
                    hasArchivedSelection
                      ? "Restore archived items before moving to draft"
                      : undefined
                  }
                  onClick={() =>
                    runBulk(
                      "DRAFT",
                      `Moved ${selectedRows.length} item(s) to draft.`
                    )
                  }
                  className="cursor-pointer rounded-full"
                >
                  <FilePenLineIcon
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                  Move to draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canArchive || bulkPending}
                  onClick={() =>
                    runBulk(
                      "ARCHIVE",
                      `Archived ${selectedRows.length} item(s).`
                    )
                  }
                  className="cursor-pointer rounded-full"
                >
                  <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
                  Archive
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canRestore || bulkPending}
                  onClick={() =>
                    runBulk(
                      "RESTORE",
                      `Restored ${selectedRows.length} item(s) to drafts.`
                    )
                  }
                  className="cursor-pointer rounded-full"
                >
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  Restore
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={bulkPending}
                  onClick={() => setSelectedIds(new Set())}
                  className="cursor-pointer rounded-full"
                >
                  <XIcon data-icon="inline-start" aria-hidden="true" />
                  Clear
                  <span className="sr-only"> selection</span>
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <HardDeleteDialog
        id={deleteTarget?.id ?? ""}
        title={deleteTarget?.title ?? ""}
        entityLabel={entityLabel}
        action={hardDeleteAction}
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onDeleted={(deletedTitle) => {
          setDeleteTarget(null)
          if (deletedTitle) {
            setNotice({
              kind: "success",
              title: `Permanently deleted "${deletedTitle}".`,
            })
          }
        }}
      />
    </div>
  )
}
