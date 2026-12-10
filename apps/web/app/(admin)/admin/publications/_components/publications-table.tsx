"use client"

import Link from "next/link"
import type {
  ParsedListQuery,
  Publication,
  PublicationType,
} from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"
import {
  bulkPublicationAction,
  hardDeletePublicationAction,
  transitionPublicationAction,
} from "@workspace/actions/publications"

import { CrudTable, type CrudColumn } from "@/components/admin/crud/crud-table"

const TYPE_SHORT_LABELS: Record<PublicationType, string> = {
  JOURNAL: "Journal",
  CONFERENCE: "Conference",
  BOOK_CHAPTER: "Book chapter",
}

const COLUMNS: CrudColumn<Publication>[] = [
  {
    key: "title",
    label: "Title",
    sortKey: "title",
    headerClassName: "min-w-[18rem]",
    cell: (row) => (
      <div className="flex min-w-0 flex-col gap-1 py-0.5">
        <Link
          href={`/admin/publications/${row.id}/edit`}
          className="line-clamp-2 font-medium text-pretty text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {row.title}
        </Link>
        <span className="truncate font-mono text-xs text-muted-foreground">
          /{row.slug}
        </span>
      </div>
    ),
  },
  {
    key: "venue",
    label: "Venue & type",
    sortKey: "venue",
    headerClassName: "min-w-[12rem]",
    cell: (row) => (
      <div className="flex max-w-64 min-w-0 flex-col items-start gap-1.5">
        <span className="line-clamp-2 text-sm text-pretty">{row.venue}</span>
        <div className="flex flex-wrap items-center gap-1">
          <Badge variant="secondary" className="max-w-full whitespace-normal">
            {TYPE_SHORT_LABELS[row.type]}
          </Badge>
          {row.isReview ? (
            <Badge variant="outline" className="max-w-full whitespace-normal">
              Review
            </Badge>
          ) : null}
        </div>
      </div>
    ),
  },
  {
    key: "year",
    label: "Year",
    sortKey: "year",
    headerClassName: "w-20",
    cell: (row) => (
      <span className="text-sm font-medium tabular-nums">{row.year}</span>
    ),
  },
  {
    key: "updatedAt",
    label: "Updated",
    sortKey: "updatedAt",
    headerClassName: "w-28",
    cell: (row) => (
      <time
        dateTime={row.updatedAt.toISOString()}
        className="text-xs whitespace-nowrap text-muted-foreground"
      >
        {new Intl.DateTimeFormat("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        }).format(row.updatedAt)}
      </time>
    ),
  },
]

export function PublicationsTable({
  rows,
  query,
}: {
  rows: Publication[]
  query: ParsedListQuery
}) {
  return (
    <CrudTable
      rows={rows}
      getRowTitle={(row) => row.title}
      basePath="/admin/publications"
      query={query}
      entityLabel="Publication"
      entityPlural="Publications"
      columns={COLUMNS}
      transitionAction={transitionPublicationAction}
      bulkAction={bulkPublicationAction}
      hardDeleteAction={hardDeletePublicationAction}
      getPublicHref={(row) =>
        row.status === "PUBLISHED" ? "/#publications" : null
      }
    />
  )
}
