"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { getAuditLogEntryAction } from "@workspace/actions/audit"
import type { AuditListQuery } from "@workspace/schemas"
import type { AuditEntryDetail, AuditLogSummary } from "@workspace/services"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"
import {
  CircleAlertIcon,
  FilterXIcon,
  ScrollTextIcon,
  XIcon,
} from "lucide-react"

import { EmptyState } from "@/components/admin/crud/empty-state"
import { buildAuditHref } from "@/lib/admin/audit-url"
import { AuditActionBadge } from "./audit-action-badge"
import { AuditEntryDialog, type AuditDialogFailure } from "./audit-entry-dialog"
import { AuditTime } from "./audit-time"

function targetBadge(item: AuditLogSummary): string | null {
  switch (item.target.state) {
    case "deleted":
      return "Deleted"
    case "trashed":
      return "In trash"
    case "unsaved":
      return "Unsaved defaults"
    default:
      return item.target.status === "ARCHIVED"
        ? "Archived"
        : item.target.status === "DRAFT"
          ? "Draft"
          : null
  }
}

function fieldsSummary(item: AuditLogSummary): string | null {
  if (item.changedFields.length === 0) return null
  const extra = item.extraChangedCount > 0 ? ` +${item.extraChangedCount}` : ""
  return `${item.changedFields.join(", ")}${extra}`
}

export function AuditView({
  items,
  query,
  hasAnyEvents,
  initialEntry,
  initialEntryMissingId,
  outOfRange,
  pagination,
}: {
  items: AuditLogSummary[]
  query: AuditListQuery
  hasAnyEvents: boolean
  initialEntry: AuditEntryDetail | null
  initialEntryMissingId: string | null
  outOfRange?: React.ReactNode
  pagination?: React.ReactNode
}) {
  const cacheRef = useRef<Map<string, AuditEntryDetail>>(new Map())
  const requestSeq = useRef(0)
  const [selected, setSelected] = useState<AuditLogSummary | null>(initialEntry)
  const [detail, setDetail] = useState<AuditEntryDetail | null>(initialEntry)
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState<AuditDialogFailure | null>(null)
  const [missingDismissed, setMissingDismissed] = useState(false)
  const seededRef = useRef(false)
  if (initialEntry && !seededRef.current) {
    cacheRef.current.set(initialEntry.id, initialEntry)
    seededRef.current = true
  }

  async function openEntry(item: AuditLogSummary) {
    const seq = ++requestSeq.current
    setSelected(item)
    setFailure(null)
    const cached = cacheRef.current.get(item.id)
    if (cached) {
      setDetail(cached)
      setLoading(false)
      return
    }
    setDetail(null)
    setLoading(true)
    const result = await getAuditLogEntryAction(item.id)
    if (seq !== requestSeq.current) return
    setLoading(false)
    if (!result.ok) {
      setFailure({
        error: result.error,
        correlationId: result.correlationId,
      })
      return
    }
    if (!result.data) {
      setFailure({
        error: "This audit entry could not be found.",
        correlationId: item.correlationId,
      })
      return
    }
    cacheRef.current.set(result.data.id, result.data)
    setDetail(result.data)
  }

  function closeDialog() {
    requestSeq.current += 1
    setSelected(null)
    setDetail(null)
    setFailure(null)
    setLoading(false)
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).has("entry")
    ) {
      window.history.replaceState(null, "", buildAuditHref(query))
    }
  }

  function dismissMissingLink() {
    setMissingDismissed(true)
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", buildAuditHref(query))
    }
  }

  let body: React.ReactNode
  if (outOfRange) {
    body = outOfRange
  } else if (!hasAnyEvents) {
    body = (
      <EmptyState
        icon={ScrollTextIcon}
        title="No audit events yet"
        description="Sign-ins, media uploads, and content changes are appended automatically with redacted before/after snapshots."
      />
    )
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={FilterXIcon}
        title="No matching audit events"
        description="No append-only events match this combination of event type, module, actor, date window, or search."
        action={
          <Link
            href="/admin/audit"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "rounded-full"
            )}
          >
            <XIcon data-icon="inline-start" aria-hidden="true" />
            Clear filters
          </Link>
        }
      />
    )
  } else {
    body = (
      <div className="overflow-hidden rounded-3xl border bg-card">
        <Table containerClassName="max-w-full">
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="w-36">
                When (IST)
              </TableHead>
              <TableHead scope="col" className="min-w-[10.5rem]">
                Event
              </TableHead>
              <TableHead scope="col" className="min-w-[16rem]">
                Subject
              </TableHead>
              <TableHead scope="col" className="min-w-[12rem]">
                Actor
              </TableHead>
              <TableHead
                scope="col"
                className="sticky end-0 z-[2] w-20 bg-card text-end"
              >
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const changed = fieldsSummary(item)
              const stateLabel = targetBadge(item)
              return (
                <TableRow key={item.id} data-audit-row data-entry-id={item.id}>
                  <TableCell>
                    <AuditTime value={item.createdAt} />
                  </TableCell>
                  <TableCell>
                    <div className="flex max-w-52 flex-col items-start gap-1.5 py-0.5">
                      <AuditActionBadge action={item.action} />
                      {changed ? (
                        <span
                          className="font-mono text-[11px] break-words text-muted-foreground"
                          title={changed}
                        >
                          {changed}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex min-w-0 flex-col gap-1 py-0.5">
                      {item.target.href ? (
                        <Link
                          href={item.target.href}
                          className="line-clamp-2 font-medium text-pretty text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <span className="line-clamp-2 font-medium text-pretty text-foreground">
                          {item.title}
                        </span>
                      )}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                        <span>{item.entityLabel}</span>
                        {item.subtitle ? (
                          <span className="line-clamp-1 max-w-72 break-words">
                            · {item.subtitle}
                          </span>
                        ) : null}
                        {stateLabel ? (
                          <Badge
                            variant="outline"
                            className="px-1.5 py-0 text-[10px]"
                          >
                            {stateLabel}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex max-w-56 flex-col gap-0.5 py-0.5">
                      {item.actorEmail ? (
                        <span
                          className="truncate text-xs text-foreground"
                          title={item.actorEmail}
                        >
                          {item.actorEmail}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Unauthenticated
                        </span>
                      )}
                      <code
                        className="font-mono text-[11px] text-muted-foreground"
                        title={`Correlation ID: ${item.correlationId}`}
                      >
                        corr {item.correlationId.slice(0, 8)}…
                      </code>
                    </div>
                  </TableCell>
                  <TableCell className="sticky end-0 z-[1] w-20 bg-card text-end shadow-[-8px_0_12px_-8px_var(--color-border)] after:pointer-events-none after:absolute after:inset-0 group-hover/row:after:bg-muted/40">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void openEntry(item)}
                      className="cursor-pointer rounded-full"
                    >
                      Details
                      <span className="sr-only">
                        : {item.actionLabel} {item.title}
                      </span>
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {initialEntryMissingId && !missingDismissed ? (
        <Alert role="status" className="border-amber-500/40 bg-amber-500/5">
          <CircleAlertIcon
            aria-hidden="true"
            className="text-amber-600 dark:text-amber-400"
          />
          <AlertTitle>Linked audit entry was not found</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              No append-only entry matches{" "}
              <code className="font-mono text-[11px]">
                {initialEntryMissingId}
              </code>
              . Current filters are unchanged.
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={dismissMissingLink}
              className="cursor-pointer rounded-full"
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {body}
      {pagination}

      <AuditEntryDialog
        summary={selected}
        detail={detail}
        loading={loading}
        failure={failure}
        query={query}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        onRetry={() => {
          if (selected) {
            cacheRef.current.delete(selected.id)
            void openEntry(selected)
          }
        }}
        onSelectRelated={(item) => void openEntry(item)}
      />
    </div>
  )
}
