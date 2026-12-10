import Link from "next/link"
import {
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  AUDIT_MAX_SEARCH_LENGTH,
  AUDIT_RANGE_LABELS,
  DEFAULT_AUDIT_PAGE_SIZE,
  type AuditListQuery,
} from "@workspace/schemas"
import type {
  AdminAuditListResult,
  AuditActorOption,
  AuditEntityOption,
} from "@workspace/services"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"
import { LockKeyholeIcon, SearchIcon, XIcon } from "lucide-react"

import { buildAuditHref, hasActiveAuditFilters } from "@/lib/admin/audit-url"
import { AuditFilterSelect } from "./audit-filter-select"

const QUICK_RANGES = ["all", "24h", "7d", "30d"] as const

function actionItems(
  counts: AdminAuditListResult["counts"]
): Record<string, string> {
  const items: Record<string, string> = {
    ALL: `All events (${counts.total})`,
  }
  for (const action of AUDIT_ACTIONS) {
    items[action] =
      `${AUDIT_ACTION_LABELS[action]} (${counts.byAction[action]})`
  }
  return items
}

function entityItems(
  entities: readonly AuditEntityOption[]
): Record<string, string> {
  const items: Record<string, string> = { ALL: "All modules" }
  for (const option of entities) {
    items[option.value] = `${option.label} (${option.count})`
  }
  return items
}

function actorItems(
  actors: readonly AuditActorOption[]
): Record<string, string> {
  const items: Record<string, string> = { ALL: "All actors" }
  for (const actor of actors) {
    items[actor.id] =
      actor.name && actor.name !== actor.email
        ? `${actor.email} — ${actor.name}`
        : actor.email
  }
  return items
}

export function AuditToolbar({
  query,
  counts,
  options,
  filteredTotal,
}: {
  query: AuditListQuery
  counts: AdminAuditListResult["counts"]
  options: AdminAuditListResult["options"]
  filteredTotal: number
}) {
  const hasFilters = hasActiveAuditFilters(query)
  const isQuickRange = (
    value: AuditListQuery["range"]
  ): value is (typeof QUICK_RANGES)[number] =>
    (QUICK_RANGES as readonly string[]).includes(value)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Filter audit log by time window"
          className="-mx-1 max-w-full overflow-x-auto px-1 pb-0.5"
        >
          <ul className="flex w-fit items-center gap-1 rounded-full bg-muted/70 p-1">
            {QUICK_RANGES.map((range) => {
              const active = query.range === range
              return (
                <li key={range}>
                  <Link
                    href={buildAuditHref(query, {
                      range,
                      from: "",
                      to: "",
                      resetPage: true,
                    })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-8 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      active
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {AUDIT_RANGE_LABELS[range]}
                  </Link>
                </li>
              )
            })}
            {query.range === "custom" ? (
              <li>
                <span
                  aria-current="page"
                  className="inline-flex h-8 items-center rounded-full bg-background px-3.5 text-sm font-medium whitespace-nowrap text-foreground shadow-xs"
                >
                  Custom IST dates
                </span>
              </li>
            ) : null}
          </ul>
        </nav>

        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <LockKeyholeIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-medium text-foreground">
              {filteredTotal}
            </strong>{" "}
            matching · {counts.total} append-only event
            {counts.total === 1 ? "" : "s"}
          </span>
        </p>
      </div>

      <form
        action="/admin/audit"
        method="get"
        role="search"
        aria-label="Filter audit log"
        className="flex min-w-0 flex-col gap-3 rounded-3xl border bg-card/60 p-4"
      >
        {query.pageSize !== DEFAULT_AUDIT_PAGE_SIZE ? (
          <input type="hidden" name="pageSize" value={String(query.pageSize)} />
        ) : null}
        {isQuickRange(query.range) && query.range !== "all" ? (
          <input type="hidden" name="range" value={query.range} />
        ) : null}

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <AuditFilterSelect
            key={`action:${query.action}`}
            id="audit-action"
            name="action"
            label="Event type"
            value={query.action}
            items={actionItems(counts)}
          />
          <AuditFilterSelect
            key={`entity:${query.entity}`}
            id="audit-entity"
            name="entity"
            label="Module"
            value={query.entity}
            items={entityItems(options.entities)}
          />
          <AuditFilterSelect
            key={`actor:${query.actorId}`}
            id="audit-actor"
            name="actor"
            label="Actor"
            value={query.actorId}
            items={actorItems(options.actors)}
          />
          <div className="min-w-0">
            <Label htmlFor="audit-q" className="mb-1.5 text-xs">
              Search IDs, correlation, or actor
            </Label>
            <div className="relative min-w-0">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="audit-q"
                name="q"
                type="search"
                defaultValue={query.q}
                maxLength={AUDIT_MAX_SEARCH_LENGTH}
                placeholder="Email, entity, UUID…"
                className="h-9 min-w-0 ps-9"
              />
            </div>
          </div>

          <div className="min-w-0">
            <Label htmlFor="audit-from" className="mb-1.5 text-xs">
              From date (IST)
            </Label>
            <Input
              id="audit-from"
              name="from"
              type="date"
              defaultValue={query.from}
              min="1970-01-01"
              max="2100-12-31"
              className="h-9 w-full min-w-0"
            />
          </div>
          <div className="min-w-0">
            <Label htmlFor="audit-to" className="mb-1.5 text-xs">
              To date (IST)
            </Label>
            <Input
              id="audit-to"
              name="to"
              type="date"
              defaultValue={query.to}
              min="1970-01-01"
              max="2100-12-31"
              className="h-9 w-full min-w-0"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2 sm:col-span-2 xl:col-span-2 xl:justify-end">
            <Button
              type="submit"
              size="sm"
              className="h-9 cursor-pointer rounded-full"
            >
              Apply filters
            </Button>
            {query.range === "custom" ? (
              <Link
                href={buildAuditHref(query, {
                  range: "all",
                  from: "",
                  to: "",
                  resetPage: true,
                })}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-9 rounded-full"
                )}
              >
                Clear dates
              </Link>
            ) : null}
            {hasFilters ? (
              <Link
                href="/admin/audit"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "h-9 rounded-full"
                )}
              >
                <XIcon data-icon="inline-start" aria-hidden="true" />
                Clear filters
              </Link>
            ) : null}
          </div>
        </div>

        <p className="text-xs text-pretty text-muted-foreground">
          Setting either date filters full IST calendar days (UTC+5:30),
          matching event timestamps. Search covers actor email, module, entry
          ID, entity ID, and correlation ID — never raw snapshot bodies.
        </p>
      </form>
    </div>
  )
}
