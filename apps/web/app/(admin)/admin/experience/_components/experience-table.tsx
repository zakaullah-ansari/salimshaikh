"use client"

import {
  bulkExperienceAction,
  hardDeleteExperienceAction,
  transitionExperienceAction,
} from "@workspace/actions/experience"
import type { Experience, ParsedListQuery } from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  FormattedDate,
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/experience"

const COLUMNS: CrudColumn<Experience>[] = [
  primaryColumn<Experience>({
    label: "Role",
    sortKey: "role",
    getTitle: (row) => row.role,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) =>
      [row.department, row.organization].filter(Boolean).join(" · "),
    getBadges: (row) => (row.isCurrent ? ["Current"] : []),
  }),
  {
    key: "startDate",
    label: "Tenure",
    sortKey: "startDate",
    headerClassName: "min-w-[11rem]",
    cell: (row) => (
      <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
        <FormattedDate value={row.startDate} />
        <span className="text-xs text-muted-foreground" aria-hidden="true">
          →
        </span>
        {row.isCurrent ? (
          <Badge variant="secondary">Present</Badge>
        ) : (
          <FormattedDate value={row.endDate} emptyLabel="—" />
        )}
      </div>
    ),
  },
  orderColumn<Experience>(),
  updatedAtColumn<Experience>(),
]

export function ExperiencesTable({
  rows,
  query,
}: {
  rows: Experience[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Experience entry"
      entityPlural="experience entries"
      getRowTitle={(row) => row.role}
      columns={COLUMNS}
      actions={{
        transition: transitionExperienceAction,
        bulk: bulkExperienceAction,
        hardDelete: hardDeleteExperienceAction,
      }}
    />
  )
}
