"use client"

import {
  bulkBlogAction,
  hardDeleteBlogAction,
  transitionBlogAction,
} from "@workspace/actions/blogs"
import type { ParsedListQuery, Blog } from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  dateColumn,
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/blogs"

const COLUMNS: CrudColumn<Blog>[] = [
  primaryColumn<Blog>({
    label: "Post",
    sortKey: "title",
    getTitle: (row) => row.title,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => `/${row.slug}`,
    monoSubtitle: true,
    getBadges: (row) => row.tags.slice(0, 3),
  }),
  {
    key: "readingTime",
    label: "Reading time",
    sortKey: "readingTime",
    headerClassName: "w-28",
    cell: (row) => (
      <Badge variant="outline" className="whitespace-nowrap tabular-nums">
        {row.readingTime} min read
      </Badge>
    ),
  },
  dateColumn<Blog>({
    key: "publishedAt",
    label: "Published",
    getValue: (row) => row.publishedAt,
    emptyLabel: "Not yet",
  }),
  updatedAtColumn<Blog>(),
]

export function BlogsTable({
  rows,
  query,
}: {
  rows: Blog[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Blog post"
      entityPlural="blog posts"
      getRowTitle={(row) => row.title}
      columns={COLUMNS}
      actions={{
        transition: transitionBlogAction,
        bulk: bulkBlogAction,
        hardDelete: hardDeleteBlogAction,
      }}
    />
  )
}
