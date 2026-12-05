import Link from "next/link"
import type { ParsedListQuery } from "@workspace/schemas"
import { TableHead } from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react"

import { buildListHref } from "@/lib/admin/list-url"

export function SortableHeader({
  label,
  sortKey,
  basePath,
  query,
  className,
}: {
  label: string
  sortKey: string
  basePath: string
  query: ParsedListQuery
  className?: string
}) {
  const active = query.sortBy === sortKey
  const nextDir = active && query.sortDir === "asc" ? "desc" : "asc"
  const ariaSort = active
    ? query.sortDir === "asc"
      ? "ascending"
      : "descending"
    : "none"
  const Icon = !active
    ? ArrowUpDownIcon
    : query.sortDir === "asc"
      ? ArrowUpIcon
      : ArrowDownIcon

  return (
    <TableHead scope="col" aria-sort={ariaSort} className={className}>
      <Link
        href={buildListHref(basePath, query, {
          sort: sortKey,
          dir: nextDir,
        })}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          active && "text-foreground"
        )}
      >
        {label}
        <Icon
          aria-hidden="true"
          className={cn("size-3.5", active ? "opacity-100" : "opacity-50")}
        />
        <span className="sr-only">
          {active
            ? `(${query.sortDir === "asc" ? "sorted ascending" : "sorted descending"}); activate to sort ${nextDir === "asc" ? "ascending" : "descending"}`
            : `; activate to sort ascending`}
        </span>
      </Link>
    </TableHead>
  )
}
