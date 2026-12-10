"use client"

import {
  bulkTeachingAction,
  hardDeleteTeachingAction,
  transitionTeachingAction,
} from "@workspace/actions/teaching"
import type { ParsedListQuery, Teaching } from "@workspace/schemas"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"
import { LEVEL_LABELS } from "./teaching-form"

const BASE = "/admin/teaching"

const COLUMNS: CrudColumn<Teaching>[] = [
  primaryColumn<Teaching>({
    label: "Course",
    sortKey: "title",
    getTitle: (row) => row.title,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => row.institution || null,
    getBadges: (row) => [
      LEVEL_LABELS[row.level],
      ...(row.category ? [row.category] : []),
    ],
  }),
  orderColumn<Teaching>(),
  updatedAtColumn<Teaching>(),
]

export function TeachingTable({
  rows,
  query,
}: {
  rows: Teaching[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Course"
      entityPlural="courses"
      getRowTitle={(row) => row.title}
      columns={COLUMNS}
      actions={{
        transition: transitionTeachingAction,
        bulk: bulkTeachingAction,
        hardDelete: hardDeleteTeachingAction,
      }}
      getPublicHref={(row) =>
        row.status === "PUBLISHED" ? "/#teaching" : null
      }
    />
  )
}
