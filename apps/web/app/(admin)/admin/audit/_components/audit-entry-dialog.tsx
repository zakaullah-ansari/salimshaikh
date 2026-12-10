"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { cn } from "@workspace/ui/lib/utils"
import {
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  ExternalLinkIcon,
  Loader2Icon,
  LockKeyholeIcon,
  RotateCcwIcon,
} from "lucide-react"

import { buildAuditHref } from "@/lib/admin/audit-url"
import { AuditActionBadge } from "./audit-action-badge"
import { AuditTime, formatAuditTimestamp } from "./audit-time"

const INLINE_LIMIT = 160
const PREVIEW_LIMIT = 1_500
const FULL_RENDER_LIMIT = 20_000

function formatValue(value: unknown): string {
  if (typeof value === "string") return value
  return JSON.stringify(value, null, 2) ?? String(value)
}

function AuditValue({
  value,
  emptyLabel = "Not set",
  regionLabel = "Audit field value",
}: {
  value: unknown
  emptyLabel?: string
  regionLabel?: string
}) {
  if (value === undefined) {
    return <span className="text-xs text-muted-foreground">{emptyLabel}</span>
  }
  if (value === null) {
    return <span className="font-mono text-xs text-muted-foreground">null</span>
  }
  if (value === "") {
    return <span className="text-xs text-muted-foreground">(empty string)</span>
  }
  if (value === "[redacted]" || value === "[truncated]") {
    return (
      <Badge variant="outline" className="font-mono text-[11px]">
        {value}
      </Badge>
    )
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return (
      <span className="font-mono text-xs tabular-nums">{String(value)}</span>
    )
  }

  const text = formatValue(value)
  if (text.length <= INLINE_LIMIT && !text.includes("\n")) {
    return (
      <span className="text-xs break-words whitespace-pre-wrap">{text}</span>
    )
  }

  const preview = text.slice(0, PREVIEW_LIMIT)
  const full = text.slice(0, FULL_RENDER_LIMIT)
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <pre
        tabIndex={0}
        role="region"
        aria-label={`${regionLabel} preview`}
        className="max-h-52 max-w-full overflow-auto rounded-xl bg-muted/50 p-2.5 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {preview}
        {text.length > PREVIEW_LIMIT ? "\n…" : ""}
      </pre>
      {text.length > PREVIEW_LIMIT ? (
        <details className="group min-w-0 text-xs">
          <summary className="w-fit cursor-pointer rounded-full px-2 py-1 font-medium text-primary-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            Show full value ({text.length.toLocaleString("en-IN")} characters)
          </summary>
          <pre
            tabIndex={0}
            role="region"
            aria-label={`Full ${regionLabel.toLowerCase()}`}
            className="mt-1.5 max-h-72 max-w-full overflow-auto rounded-xl border bg-muted/30 p-2.5 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {full}
            {text.length > FULL_RENDER_LIMIT
              ? `\n… [display truncated after ${FULL_RENDER_LIMIT.toLocaleString("en-IN")} characters; stored snapshot is unchanged]`
              : ""}
          </pre>
        </details>
      ) : null}
    </div>
  )
}

function CopyValueButton({
  label,
  text,
  copiedKey,
  itemKey,
  onCopy,
}: {
  label: string
  text: string
  copiedKey: string | null
  itemKey: string
  onCopy: (key: string, value: string) => void
}) {
  const copied = copiedKey === itemKey
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      aria-label={`Copy ${label}`}
      onClick={() => onCopy(itemKey, text)}
      className="h-6 shrink-0 cursor-pointer rounded-full px-2 text-[11px]"
    >
      {copied ? (
        <CheckIcon data-icon="inline-start" aria-hidden="true" />
      ) : (
        <CopyIcon data-icon="inline-start" aria-hidden="true" />
      )}
      {copied ? "Copied" : "Copy"}
    </Button>
  )
}

function MetaRow({
  label,
  copyKey,
  copyText,
  copiedKey,
  onCopy,
  children,
  wide = false,
}: {
  label: string
  copyKey?: string
  copyText?: string | null
  copiedKey: string | null
  onCopy: (key: string, value: string) => void
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border bg-muted/20 p-3",
        wide && "sm:col-span-2"
      )}
    >
      <dt className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        {copyKey && copyText ? (
          <CopyValueButton
            label={label.toLowerCase()}
            text={copyText}
            copiedKey={copiedKey}
            itemKey={copyKey}
            onCopy={onCopy}
          />
        ) : null}
      </dt>
      <dd className="mt-1 min-w-0 text-xs break-words">{children}</dd>
    </div>
  )
}

function DiffRows({
  detail,
  fields,
  changed,
}: {
  detail: AuditEntryDetail
  fields: readonly string[]
  changed: boolean
}) {
  const before = detail.diff?.before ?? null
  const after = detail.diff?.after ?? null
  return (
    <ul className="flex flex-col gap-2">
      {fields.map((field) => (
        <li
          key={field}
          data-diff-field={field}
          className={cn(
            "min-w-0 rounded-2xl border p-3",
            changed ? "bg-card" : "bg-muted/15"
          )}
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium break-all">
              {field}
            </code>
            {!changed ? (
              <span className="text-[11px] text-muted-foreground">
                Unchanged
              </span>
            ) : before && !(field in before) ? (
              <Badge variant="secondary" className="text-[10px]">
                Added
              </Badge>
            ) : after && !(field in after) ? (
              <Badge variant="outline" className="text-[10px]">
                Removed
              </Badge>
            ) : null}
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
            <div className="min-w-0">
              <p className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Before
              </p>
              <AuditValue
                value={before ? before[field] : undefined}
                emptyLabel={before ? "Not set" : "No before snapshot"}
                regionLabel={`Before value for ${field}`}
              />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                After
              </p>
              <AuditValue
                value={after ? after[field] : undefined}
                emptyLabel={after ? "Not set" : "No after snapshot"}
                regionLabel={`After value for ${field}`}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}

export interface AuditDialogFailure {
  error: string
  correlationId: string
}

export function AuditEntryDialog({
  summary,
  detail,
  loading,
  failure,
  query,
  open,
  onOpenChange,
  onRetry,
  onSelectRelated,
}: {
  summary: AuditLogSummary | null
  detail: AuditEntryDetail | null
  loading: boolean
  failure: AuditDialogFailure | null
  query: AuditListQuery
  open: boolean
  onOpenChange: (open: boolean) => void
  onRetry: () => void
  onSelectRelated: (item: AuditLogSummary) => void
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const activeId = summary?.id ?? null

  useEffect(() => {
    setCopiedKey(null)
  }, [activeId])

  useEffect(() => {
    if (!copiedKey) return
    const timer = window.setTimeout(() => setCopiedKey(null), 1500)
    return () => window.clearTimeout(timer)
  }, [copiedKey])

  if (!summary) return null
  const shown = detail && detail.id === summary.id ? detail : null

  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
    } catch {
      // Mono value stays visible & selectable if clipboard permission is denied.
    }
  }

  const targetStateLabel = shown
    ? shown.target.state === "deleted"
      ? "Permanently deleted"
      : shown.target.state === "trashed"
        ? "In media trash"
        : shown.target.state === "unsaved"
          ? "Defaults not saved yet"
          : shown.target.status === "ARCHIVED"
            ? "Archived"
            : shown.target.status === "DRAFT"
              ? "Draft"
              : null
    : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pe-8">
            <AuditActionBadge action={summary.action} />
            <Badge variant="outline" className="rounded-full">
              {summary.entityLabel}
            </Badge>
          </div>
          <DialogTitle className="break-words">{summary.title}</DialogTitle>
          <DialogDescription>
            Recorded {formatAuditTimestamp(summary.createdAt)} · Entry{" "}
            <code className="font-mono text-[11px]">
              {summary.id.slice(0, 8)}…
            </code>
          </DialogDescription>
        </DialogHeader>

        {failure ? (
          <Alert variant="destructive" role="alert" className="mt-4">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{failure.error}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Reference: <code>{failure.correlationId}</code>
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={onRetry}
                className="cursor-pointer rounded-full"
              >
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {!shown && loading && !failure ? (
          <div
            className="mt-4 flex items-center gap-2 rounded-2xl border bg-muted/20 p-4 text-sm text-muted-foreground"
            role="status"
          >
            <Loader2Icon
              className="size-4 motion-safe:animate-spin"
              aria-hidden="true"
            />
            Loading redacted field snapshot…
          </div>
        ) : null}

        {shown ? (
          <div className="mt-4 flex min-w-0 flex-col gap-5">
            {shown.target.href ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-primary-soft/40 p-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium">
                    {shown.target.state === "module"
                      ? `${shown.entityLabel} module`
                      : shown.entity === "Media"
                        ? "Locate in Media library"
                        : `Open ${shown.entityLabel.toLowerCase()} in admin`}
                  </p>
                  <p className="text-xs break-all text-muted-foreground">
                    {shown.target.href}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {targetStateLabel ? (
                    <Badge variant="outline">{targetStateLabel}</Badge>
                  ) : null}
                  <Link
                    href={shown.target.href}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "rounded-full"
                    )}
                  >
                    <ExternalLinkIcon
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    {shown.target.state === "module"
                      ? "Open module"
                      : shown.entity === "Media"
                        ? "Open in library"
                        : "Open editor"}
                  </Link>
                </div>
              </div>
            ) : targetStateLabel ? (
              <p className="rounded-2xl border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                <strong className="font-medium text-foreground">
                  {targetStateLabel}:
                </strong>{" "}
                {shown.target.state === "deleted"
                  ? "the target record no longer exists, so no edit link is offered."
                  : "save the singleton once to create its live database row."}
              </p>
            ) : null}

            <section aria-label="Audit metadata">
              <dl className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
                <MetaRow
                  label="Actor"
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                >
                  {shown.actorEmail ? (
                    <div className="flex flex-col gap-1">
                      <span className="font-medium break-all">
                        {shown.actorEmail}
                      </span>
                      {shown.actorName ? (
                        <span className="text-muted-foreground">
                          {shown.actorName}
                        </span>
                      ) : null}
                      {shown.actorId && shown.actorId !== "ALL" ? (
                        <Link
                          href={buildAuditHref(query, {
                            actorId: shown.actorId,
                            action: "ALL",
                            entity: "ALL",
                            range: "all",
                            from: "",
                            to: "",
                            q: "",
                            resetPage: true,
                          })}
                          className="w-fit text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
                        >
                          Filter by this actor
                        </Link>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">
                      Unauthenticated request (attempted email is never stored
                      in plain text)
                    </span>
                  )}
                </MetaRow>

                <MetaRow
                  label="Recorded at"
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                >
                  <div className="flex flex-col gap-0.5">
                    <span>{formatAuditTimestamp(shown.createdAt)}</span>
                    <code className="font-mono text-[11px] text-muted-foreground">
                      {shown.createdAt}
                    </code>
                  </div>
                </MetaRow>

                <MetaRow
                  label="Entry ID"
                  copyKey="entry-id"
                  copyText={shown.id}
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                >
                  <code className="font-mono text-[11px] break-all">
                    {shown.id}
                  </code>
                </MetaRow>

                <MetaRow
                  label="Correlation ID"
                  copyKey="correlation-id"
                  copyText={shown.correlationId}
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                >
                  <div className="flex flex-col gap-1">
                    <code className="font-mono text-[11px] break-all">
                      {shown.correlationId}
                    </code>
                    <Link
                      href={buildAuditHref(query, {
                        q: shown.correlationId,
                        action: "ALL",
                        entity: "ALL",
                        actorId: "ALL",
                        range: "all",
                        from: "",
                        to: "",
                        resetPage: true,
                      })}
                      className="w-fit text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
                    >
                      All events with this correlation ID
                    </Link>
                  </div>
                </MetaRow>

                <MetaRow
                  label="Entity ID"
                  copyKey="entity-id"
                  copyText={shown.entityId}
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                >
                  {shown.entityId ? (
                    <code className="font-mono text-[11px] break-all">
                      {shown.entityId}
                    </code>
                  ) : (
                    <span className="text-muted-foreground">
                      Module-wide (reorder or bulk action)
                    </span>
                  )}
                </MetaRow>

                <MetaRow
                  label="IP address"
                  copyKey="ip"
                  copyText={shown.ip}
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                >
                  {shown.ip ? (
                    <code className="font-mono text-[11px] break-all">
                      {shown.ip}
                    </code>
                  ) : (
                    <span className="text-muted-foreground">Not recorded</span>
                  )}
                </MetaRow>

                <MetaRow
                  label="User agent"
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                  wide
                >
                  <span className="break-all text-muted-foreground">
                    {shown.userAgent ?? "Not recorded"}
                  </span>
                </MetaRow>
              </dl>
            </section>

            <section
              aria-labelledby="audit-diff-heading"
              className="flex min-w-0 flex-col gap-2.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3
                  id="audit-diff-heading"
                  className="font-heading text-sm font-semibold"
                >
                  Field snapshot
                </h3>
                <span className="text-xs text-muted-foreground">
                  {shown.diff
                    ? `${shown.changedFields.length} changed · ${shown.unchangedFields.length} unchanged`
                    : "No snapshot recorded"}
                </span>
              </div>

              {!shown.diff ? (
                <p className="rounded-2xl border border-dashed bg-muted/15 p-3 text-xs text-muted-foreground">
                  Sign-in and sign-out events record actor, timestamp, request
                  correlation ID, IP, and user agent without a content diff.
                </p>
              ) : shown.changedFields.length === 0 ? (
                <p className="rounded-2xl border border-dashed bg-muted/15 p-3 text-xs text-muted-foreground">
                  No content fields changed beyond the revision timestamp.
                </p>
              ) : (
                <DiffRows detail={shown} fields={shown.changedFields} changed />
              )}

              {shown.diff && shown.unchangedFields.length > 0 ? (
                <details className="min-w-0 rounded-2xl border bg-muted/10 p-3">
                  <summary className="w-fit cursor-pointer rounded-full text-xs font-medium text-primary-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    Show {shown.unchangedFields.length} unchanged field
                    {shown.unchangedFields.length === 1 ? "" : "s"}
                  </summary>
                  <div className="mt-3">
                    <DiffRows
                      detail={shown}
                      fields={shown.unchangedFields}
                      changed={false}
                    />
                  </div>
                </details>
              ) : null}
            </section>

            {shown.affectedItems.length > 0 ? (
              <section
                aria-labelledby="audit-affected-heading"
                className="flex min-w-0 flex-col gap-2"
              >
                <h3
                  id="audit-affected-heading"
                  className="font-heading text-sm font-semibold"
                >
                  Affected items ({shown.affectedItems.length})
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {shown.affectedItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/15 px-3 py-2 text-xs"
                    >
                      <span className="min-w-0 font-medium break-words">
                        {item.title}
                      </span>
                      {item.href ? (
                        <Link
                          href={item.href}
                          className="shrink-0 font-medium text-primary-strong underline-offset-4 hover:underline"
                        >
                          Open editor
                        </Link>
                      ) : (
                        <span className="shrink-0 text-muted-foreground">
                          No longer exists
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {shown.related.length > 0 ? (
              <section
                aria-labelledby="audit-related-heading"
                className="flex min-w-0 flex-col gap-2"
              >
                <div>
                  <h3
                    id="audit-related-heading"
                    className="font-heading text-sm font-semibold"
                  >
                    Same correlation ID ({shown.related.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Other append-only events recorded for this request
                    (chronological, up to 10).
                  </p>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {shown.related.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onSelectRelated(item)}
                        className="flex w-full min-w-0 cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-start transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <span className="flex min-w-0 flex-wrap items-center gap-2">
                          <AuditActionBadge action={item.action} />
                          <span className="min-w-0 text-xs font-medium break-words">
                            {item.title}
                          </span>
                        </span>
                        <AuditTime value={item.createdAt} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <p className="flex items-start gap-2 rounded-2xl bg-muted/40 px-3 py-2.5 text-xs text-pretty text-muted-foreground">
              <LockKeyholeIcon
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                Append-only record: Postgres triggers reject <code>UPDATE</code>
                , <code>DELETE</code>, and <code>TRUNCATE</code> on{" "}
                <code>audit_logs</code>. Passwords, tokens, secrets, hashes,
                cookies, and authorization headers are redacted before storage
                and again on read.
              </span>
            </p>
          </div>
        ) : null}

        <DialogFooter className="mt-5">
          {shown ? (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void copyValue(
                  "entry-link",
                  `${window.location.origin}${buildAuditHref(query, { entry: shown.id })}`
                )
              }
              className="cursor-pointer rounded-full"
            >
              {copiedKey === "entry-link" ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copiedKey === "entry-link" ? "Link copied" : "Copy entry link"}
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer rounded-full"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
