"use client"

import {
  bulkArticleAction,
  hardDeleteArticleAction,
  transitionArticleAction,
} from "@workspace/actions/articles"
import type { ParsedListQuery, Article } from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  dateColumn,
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/articles"

const COLUMNS: CrudColumn<Article>[] = [
  primaryColumn<Article>({
    label: "Article",
    sortKey: "title",
    getTitle: (row) => row.title,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => `/${row.slug}`,
    monoSubtitle: true,
  }),
  {
    key: "tags",
    label: "Tags",
    headerClassName: "min-w-[10rem]",
    cell: (row) => (
      <div className="flex max-w-60 flex-wrap gap-1">
        {row.tags.length > 0 ? (
          row.tags.slice(0, 3).map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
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
  dateColumn<Article>({
    key: "publishedAt",
    label: "Published",
    getValue: (row) => row.publishedAt,
    emptyLabel: "Not yet",
  }),
  updatedAtColumn<Article>(),
]

export function ArticlesTable({
  rows,
  query,
}: {
  rows: Article[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Article"
      entityPlural="articles"
      getRowTitle={(row) => row.title}
      columns={COLUMNS}
      actions={{
        transition: transitionArticleAction,
        bulk: bulkArticleAction,
        hardDelete: hardDeleteArticleAction,
      }}
    />
  )
}
