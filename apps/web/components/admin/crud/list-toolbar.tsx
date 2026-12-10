import * as React from "react"
import Link from "next/link"
import type {
  ListStatusFilter,
  ParsedListQuery,
  SearchParamsInput,
} from "@workspace/schemas"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"
import { SearchIcon, XIcon } from "lucide-react"

import { buildListHref, hiddenFilterInputs } from "@/lib/admin/list-url"

export interface StatusCounts {
  ALL: number
  DRAFT: number
  PUBLISHED: number
  ARCHIVED: number
}

const TABS: readonly { value: ListStatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PUBLISHED", label: "Published" },
  { value: "DRAFT", label: "Drafts" },
  { value: "ARCHIVED", label: "Archived" },
]

export function ListToolbar({
  basePath,
  query,
  rawParams,
  counts,
  entityPlural,
  actions,
}: {
  basePath: string
  query: ParsedListQuery
  rawParams?: SearchParamsInput
  counts?: StatusCounts
  entityPlural: string
  actions?: React.ReactNode
}) {
  const searchId = `search-${basePath.replace(/[^a-z0-9]+/gi, "-")}`
  const hidden = hiddenFilterInputs(query, rawParams)
  const hasFilters = query.search.length > 0 || query.statusFilter !== "ALL"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav
          aria-label="Filter by status"
          className="-mx-1 overflow-x-auto px-1 pb-0.5"
        >
          <ul className="flex w-fit items-center gap-1 rounded-full bg-muted/70 p-1">
            {TABS.map((tab) => {
              const active = query.statusFilter === tab.value
              const count = counts?.[tab.value]
              return (
                <li key={tab.value}>
                  <Link
                    href={buildListHref(basePath, query, {
                      status: tab.value,
                      resetPage: true,
                    })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      active
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                    {typeof count === "number" ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                          active
                            ? "bg-primary-soft text-primary-strong"
                            : "bg-background/80 text-muted-foreground"
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>

      <form
        action={basePath}
        method="get"
        role="search"
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Label htmlFor={searchId} className="sr-only">
            Search {entityPlural}
          </Label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={searchId}
            name="q"
            type="search"
            defaultValue={query.search}
            maxLength={200}
            placeholder={`Search ${entityPlural.toLowerCase()}…`}
            className="ps-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            variant="outline"
            className="cursor-pointer rounded-full"
          >
            Search
          </Button>
          {hasFilters ? (
            <Link
              href={basePath}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "rounded-full"
              )}
            >
              <XIcon data-icon="inline-start" aria-hidden="true" />
              Clear filters
            </Link>
          ) : null}
        </div>
      </form>
    </div>
  )
}
