"use client"

import {
  bulkEducationAction,
  hardDeleteEducationAction,
  transitionEducationAction,
} from "@workspace/actions/education"
import type { Education, ParsedListQuery } from "@workspace/schemas"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/education"

const COLUMNS: CrudColumn<Education>[] = [
  primaryColumn<Education>({
    label: "Degree",
    sortKey: "degree",
    getTitle: (row) =>
      row.field ? `${row.degree} — ${row.field}` : row.degree,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => row.institution,
    getBadges: (row) => (row.isDoctorate ? ["Doctorate"] : []),
  }),
  {
    key: "year",
    label: "Year",
    sortKey: "year",
    headerClassName: "w-24",
    cell: (row) => (
      <span className="text-sm font-medium tabular-nums">{row.year}</span>
    ),
  },
  orderColumn<Education>(),
  updatedAtColumn<Education>(),
]

export function EducationTable({
  rows,
  query,
}: {
  rows: Education[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Education entry"
      entityPlural="education entries"
      getRowTitle={(row) => row.degree}
      columns={COLUMNS}
      actions={{
        transition: transitionEducationAction,
        bulk: bulkEducationAction,
        hardDelete: hardDeleteEducationAction,
      }}
      getPublicHref={(row) => (row.status === "PUBLISHED" ? "/#about" : null)}
    />
  )
}
