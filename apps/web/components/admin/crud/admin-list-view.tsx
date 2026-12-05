import * as React from "react"
import { Suspense } from "react"
import Link from "next/link"
import type { ParsedListQuery, SearchParamsInput } from "@workspace/schemas"
import type { AdminContentListResult } from "@workspace/services"
import { buttonVariants } from "@workspace/ui/components/button"
import { PlusIcon } from "lucide-react"

import { PageHeader } from "@/components/admin/page-header"
import { EmptyState } from "./empty-state"
import { ListPagination } from "./pagination"
import { ListToolbar } from "./list-toolbar"
import { OutOfRangePage } from "./out-of-range"
import { SavedNotice } from "./saved-notice"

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
  renderTable: (rows: TDomain[], query: ParsedListQuery) => React.ReactNode
}

/**
 * Shared server-rendered list page composition: header, post-save toast, status
 * tabs + search, empty / no-matches / out-of-range / table states, pagination.
 * Each module's `page.tsx` only fetches data and supplies its columns.
 */
export function AdminListView<TDomain>({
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
        actions={toolbarActions}
      />

      {outOfRange ? (
        <OutOfRangePage
          basePath={basePath}
          query={query}
          total={result.total}
          entityPlural={entityPlural}
        />
      ) : !hasAnyItems ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={newLink}
        />
      ) : result.items.length === 0 && isFiltering ? (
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
      ) : (
        renderTable(result.items, query)
      )}

      {!outOfRange && result.total > 0 ? (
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
