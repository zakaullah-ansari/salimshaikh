"use client"

import * as React from "react"
import Link from "next/link"
import { Badge } from "@workspace/ui/components/badge"

import type { CrudColumn, CrudRow } from "./crud-table"

const IST_DATE = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
})

export function FormattedDate({
  value,
  emptyLabel = "—",
}: {
  value: Date | null | undefined
  emptyLabel?: string
}) {
  if (!value) {
    return <span className="text-xs text-muted-foreground">{emptyLabel}</span>
  }
  return (
    <time
      dateTime={value.toISOString()}
      className="text-xs whitespace-nowrap text-muted-foreground"
    >
      {IST_DATE.format(value)}
    </time>
  )
}

/** Standard linked primary column: title + optional slug/subtitle + optional badges. */
export function primaryColumn<T extends CrudRow>(options: {
  label: string
  sortKey: string
  getTitle: (row: T) => string
  getHref: (row: T) => string
  getSubtitle?: (row: T) => string | null
  monoSubtitle?: boolean
  getBadges?: (row: T) => string[]
  minWidth?: string
}): CrudColumn<T> {
  return {
    key: options.sortKey,
    label: options.label,
    sortKey: options.sortKey,
    headerClassName: options.minWidth ?? "min-w-[16rem]",
    cell: (row) => {
      const subtitle = options.getSubtitle?.(row)
      const badges = options.getBadges?.(row) ?? []
      return (
        <div className="flex min-w-0 flex-col gap-1 py-0.5">
          <Link
            href={options.getHref(row)}
            className="line-clamp-2 font-medium text-pretty text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {options.getTitle(row)}
          </Link>
          {subtitle ? (
            <span
              className={
                options.monoSubtitle
                  ? "truncate font-mono text-xs text-muted-foreground"
                  : "line-clamp-1 text-xs text-muted-foreground"
              }
            >
              {subtitle}
            </span>
          ) : null}
          {badges.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {badges.map((badge) => (
                <Badge
                  key={badge}
                  variant="secondary"
                  className="max-w-full whitespace-normal"
                >
                  {badge}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      )
    },
  }
}

export function updatedAtColumn<
  T extends CrudRow & { updatedAt: Date },
>(): CrudColumn<T> {
  return {
    key: "updatedAt",
    label: "Updated",
    sortKey: "updatedAt",
    headerClassName: "w-28",
    cell: (row) => <FormattedDate value={row.updatedAt} />,
  }
}

/** Displays 1-based position (`#1`, `#2`) over the 0-based dense `order` column. */
export function orderColumn<
  T extends CrudRow & { order: number },
>(): CrudColumn<T> {
  return {
    key: "order",
    label: "Order",
    sortKey: "order",
    headerClassName: "w-20",
    cell: (row) => (
      <span className="text-xs font-medium text-muted-foreground tabular-nums">
        #{row.order + 1}
      </span>
    ),
  }
}

export function dateColumn<T extends CrudRow>(options: {
  key: string
  label: string
  getValue: (row: T) => Date | null
  emptyLabel?: string
}): CrudColumn<T> {
  return {
    key: options.key,
    label: options.label,
    sortKey: options.key,
    headerClassName: "w-28",
    cell: (row) => (
      <FormattedDate
        value={options.getValue(row)}
        emptyLabel={options.emptyLabel}
      />
    ),
  }
}
