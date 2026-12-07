"use client"

import {
  bulkAchievementAction,
  hardDeleteAchievementAction,
  transitionAchievementAction,
} from "@workspace/actions/achievements"
import type { ParsedListQuery, Achievement } from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  dateColumn,
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/achievements"

const COLUMNS: CrudColumn<Achievement>[] = [
  primaryColumn<Achievement>({
    label: "Achievement",
    sortKey: "title",
    getTitle: (row) => row.title,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => row.issuer || null,
  }),
  dateColumn<Achievement>({
    key: "achievedOn",
    label: "Achieved",
    getValue: (row) => row.achievedOn,
  }),
  orderColumn<Achievement>(),
  updatedAtColumn<Achievement>(),
]

export function AchievementsTable({
  rows,
  query,
}: {
  rows: Achievement[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Achievement"
      entityPlural="achievements"
      getRowTitle={(row) => row.title}
      columns={COLUMNS}
      actions={{
        transition: transitionAchievementAction,
        bulk: bulkAchievementAction,
        hardDelete: hardDeleteAchievementAction,
      }}
      getPublicHref={(row) =>
        row.status === "PUBLISHED" ? "/#research" : null
      }
    />
  )
}
