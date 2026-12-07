"use client"

import type { ParsedListQuery } from "@workspace/schemas"

import { CrudTable, type CrudColumn, type CrudRow } from "./crud-table"
import type {
  BulkTransitionAction,
  HardDeleteFormAction,
  StatusTransitionAction,
} from "./types"

export interface ModuleTableActions {
  transition: StatusTransitionAction
  bulk: BulkTransitionAction
  hardDelete: HardDeleteFormAction
}

/** Binds a module's Server Actions to `<CrudTable>` so tables only define columns. */
export function ContentModuleTable<TDomain extends CrudRow>({
  rows,
  query,
  basePath,
  entityLabel,
  entityPlural,
  getRowTitle,
  columns,
  actions,
  getPublicHref,
}: {
  rows: TDomain[]
  query: ParsedListQuery
  basePath: string
  entityLabel: string
  entityPlural: string
  getRowTitle: (row: TDomain) => string
  columns: CrudColumn<TDomain>[]
  actions: ModuleTableActions
  getPublicHref?: (row: TDomain) => string | null
}) {
  return (
    <CrudTable
      rows={rows}
      getRowTitle={getRowTitle}
      basePath={basePath}
      query={query}
      entityLabel={entityLabel}
      entityPlural={entityPlural}
      columns={columns}
      transitionAction={actions.transition}
      bulkAction={actions.bulk}
      hardDeleteAction={actions.hardDelete}
      getPublicHref={getPublicHref}
    />
  )
}
