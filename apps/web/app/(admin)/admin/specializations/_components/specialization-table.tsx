"use client"

import {
  bulkSpecializationAction,
  hardDeleteSpecializationAction,
  transitionSpecializationAction,
} from "@workspace/actions/specializations"
import type { ParsedListQuery, Specialization } from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  dateColumn,
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/specializations"

const COLUMNS: CrudColumn<Specialization>[] = [
  primaryColumn<Specialization>({
    label: "Research area",
    sortKey: "title",
    getTitle: (row) => row.title,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => `/${row.slug}`,
    monoSubtitle: true,
    getBadges: (row) => [
      ...(row.flagship ? ["Flagship"] : []),
      ...(row.wide ? ["Wide card"] : []),
    ],
  }),
  {
    key: "eyebrow",
    label: "Tags",
    headerClassName: "min-w-[12rem]",
    cell: (row) => (
      <div className="flex max-w-64 flex-wrap gap-1">
        {row.tags.length > 0 ? (
          row.tags.slice(0, 4).map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              className="max-w-full whitespace-normal"
            >
              {tag}
            </Badge>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </div>
    ),
  },
  orderColumn<Specialization>(),
  updatedAtColumn<Specialization>(),
]

export function SpecializationsTable({
  rows,
  query,
}: {
  rows: Specialization[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Specialization"
      entityPlural="specializations"
      getRowTitle={(row) => row.title}
      columns={COLUMNS}
      actions={{
        transition: transitionSpecializationAction,
        bulk: bulkSpecializationAction,
        hardDelete: hardDeleteSpecializationAction,
      }}
      getPublicHref={(row) =>
        row.status === "PUBLISHED" ? "/#research" : null
      }
    />
  )
}
