import * as React from "react"
import { Suspense } from "react"
import Link from "next/link"
import type { ParsedListQuery, SearchParamsInput } from "@workspace/schemas"
import type { AdminContentListResult } from "@workspace/services"
import { buttonVariants } from "@workspace/ui/components/button"
import { ArrowUpDownIcon, Table2Icon, PlusIcon } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"

import { PageHeader } from "@/components/admin/page-header"
import { buildListHref } from "@/lib/admin/list-url"
import { EmptyState } from "./empty-state"
import { ListPagination } from "./pagination"
import { ListToolbar } from "./list-toolbar"
import { OutOfRangePage } from "./out-of-range"
import { ReorderList } from "./reorder-list"
import { SavedNotice } from "./saved-notice"
import type { ReorderAction } from "./types"

export interface ListReorderConfig<TDomain> {
  action: ReorderAction
  getTitle: (row: TDomain) => string
  getSubtitle?: (row: TDomain) => string | null
}

export interface AdminListViewProps<TDomain> {
  title: string
  description: string
  basePath: string
  entityLabel: string
  entityPlural: string
  rawParams: SearchParamsInput
  data: AdminContentListResult<TDomain>
  emptyTitle: string
  emptyDescription: string
  headerActions?: React.ReactNode
  toolbarActions?: React.ReactNode
  /** Enables full-set manual ordering (only offered when all active rows fit one page). */
  reorder?: ListReorderConfig<TDomain>
  renderTable: (rows: TDomain[], query: ParsedListQuery) => React.ReactNode
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * Shared server-rendered list page composition: header, post-save toast, status
 * tabs + search, optional full-set reorder mode, empty / no-matches /
 * out-of-range / table states, pagination.
 */
export function AdminListView<
  TDomain extends { id: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED" },
>({
  title,
  description,
  basePath,
  entityLabel,
  entityPlural,
  rawParams,
  data,
  emptyTitle,
  emptyDescription,
  headerActions,
  toolbarActions,
  reorder,
  renderTable,
}: AdminListViewProps<TDomain>) {
  const { query, result, counts, outOfRange } = data

  const newLink = (
    <Link href={`${basePath}/new`} className={buttonVariants()}>
      <PlusIcon data-icon="inline-start" aria-hidden="true" />
      New {entityLabel.toLowerCase()}
    </Link>
  )

  const hasAnyItems = counts.ALL > 0
  const isFiltering = query.search.length > 0 || query.statusFilter !== "ALL"
  const isOrderView = firstParam(rawParams.view) === "order"

  // Reorder compacts submitted rows to 0..n-1, so it must operate on the ENTIRE
  // unfiltered active set (all statuses, no search, single page, <= 50 rows).
  const unfilteredAll =
    !outOfRange &&
    !isFiltering &&
    result.total > 1 &&
    result.total <= 50 &&
    result.items.length === result.total &&
    query.sortBy === "order" &&
    query.sortDir === "asc"
  const canEnterReorder =
    Boolean(reorder) &&
    !outOfRange &&
    !isFiltering &&
    result.total > 1 &&
    result.total <= 50

  const reorderHref = `${basePath}?${new URLSearchParams({
    sort: "order",
    dir: "asc",
    pageSize: "50",
    view: "order",
  }).toString()}`
  const tableHref = buildListHref(basePath, query, { resetPage: true })

  let modeToggle: React.ReactNode = null
  if (reorder && isOrderView) {
    modeToggle = (
      <Link
        href={basePath}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "rounded-full"
        )}
      >
        <Table2Icon data-icon="inline-start" aria-hidden="true" />
        Back to table
      </Link>
    )
  } else if (reorder && canEnterReorder) {
    modeToggle = (
      <Link
        href={reorderHref}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "rounded-full"
        )}
      >
        <ArrowUpDownIcon data-icon="inline-start" aria-hidden="true" />
        Reorder
      </Link>
    )
  }

  const combinedToolbarActions =
    toolbarActions || modeToggle ? (
      <>
        {modeToggle}
        {toolbarActions}
      </>
    ) : undefined

  let body: React.ReactNode
  if (reorder && isOrderView && !outOfRange) {
    body = unfilteredAll ? (
      <ReorderList
        items={result.items.map((row) => ({
          id: row.id,
          title: reorder.getTitle(row),
          subtitle: reorder.getSubtitle?.(row) ?? null,
          status: row.status,
        }))}
        entityPlural={entityPlural}
        reorderAction={reorder.action}
      />
    ) : (
      <EmptyState
        title={
          result.total > 50
            ? `Ordering is available for up to 50 ${entityPlural.toLowerCase()}`
            : `Clear filters to reorder ${entityPlural.toLowerCase()}`
        }
        description="Manual ordering arranges the full set of items at once so hidden or filtered items never lose their positions."
        action={
          <Link href={reorderHref} className={buttonVariants()}>
            View all {entityPlural.toLowerCase()} in order
          </Link>
        }
      />
    )
  } else if (outOfRange) {
    body = (
      <OutOfRangePage
        basePath={basePath}
        query={query}
        total={result.total}
        entityPlural={entityPlural}
      />
    )
  } else if (!hasAnyItems) {
    body = (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={newLink}
      />
    )
  } else if (result.items.length === 0 && isFiltering) {
    body = (
      <EmptyState
        title={`No matching ${entityPlural.toLowerCase()}`}
        description={`No ${entityPlural.toLowerCase()} match the current search or status filter. Try clearing your filters.`}
        action={
          <Link
            href={basePath}
            className={buttonVariants({ variant: "outline" })}
          >
            Clear filters
          </Link>
        }
      />
    )
  } else {
    body = renderTable(result.items, query)
  }

  const showPagination =
    !isOrderView &&
    !outOfRange &&
    result.total > 0 &&
    !(result.items.length === 0 && isFiltering)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Suspense fallback={null}>
        <SavedNotice entityLabel={entityLabel} />
      </Suspense>

      <PageHeader
        title={title}
        description={description}
        actions={
          headerActions ? (
            <>
              {headerActions}
              {newLink}
            </>
          ) : (
            newLink
          )
        }
      />

      <ListToolbar
        basePath={basePath}
        query={query}
        rawParams={rawParams}
        counts={counts}
        entityPlural={entityPlural}
        actions={combinedToolbarActions}
      />

      {body}

      {showPagination ? (
        <ListPagination
          basePath={basePath}
          query={query}
          total={result.total}
          entityPlural={entityPlural}
        />
      ) : null}
    </div>
  )
}
